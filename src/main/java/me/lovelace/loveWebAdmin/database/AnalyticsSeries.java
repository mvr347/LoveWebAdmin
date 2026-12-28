package me.lovelace.loveWebAdmin.database;

import me.lovelace.loveWebAdmin.managers.PluginTickSampler;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * Временные ряды для страницы статистики. Время везде — секунды Unix (UTC), интервалы группируются
 * целочисленным делением. Класс только читает; соединением владеет DatabaseManager и вызывает его
 * под своей блокировкой.
 */
public final class AnalyticsSeries {
  public static final Set<String> METRICS =
      Set.of("online", "players", "performance", "plugins", "moderation", "chat", "security");

  private static final String AUTH_FILTER =
      "(LOWER(action) LIKE '%вошёл%' OR LOWER(action) LIKE '%вошел%' OR LOWER(action) LIKE '%вышел%'"
          + " OR LOWER(action) LIKE '%вход%' OR LOWER(action) LIKE '%сесси%' OR LOWER(action) LIKE '%2fa%'"
          + " OR LOWER(action) LIKE '%парол%')";

  private final Connection connection;

  public AnalyticsSeries(Connection connection) {
    this.connection = connection;
  }

  /** Размер интервала по длине периода: до ~300 точек на график. */
  public static long autoBucket(long from, long to) {
    long span = Math.max(1, to - from);
    if (span <= 36L * 3600) return 300;
    if (span <= 8L * 86400) return 3600;
    if (span <= 35L * 86400) return 6L * 3600;
    return 86400;
  }

  /** Принимает секунды или миллисекунды (старый интерфейс присылал миллисекунды). */
  public static long toSeconds(long value) {
    return value > 100_000_000_000L ? value / 1000 : value;
  }

  public Map<String, Object> query(String metric, long from, long to, long bucket)
      throws SQLException {
    if (!METRICS.contains(metric)) throw new IllegalArgumentException("Неизвестный показатель");
    if (to <= from) throw new IllegalArgumentException("Конец периода раньше начала");
    if (to - from > 366L * 86400) throw new IllegalArgumentException("Период длиннее года");
    long step = bucket > 0 ? Math.max(60, bucket) : autoBucket(from, to);
    var result = new LinkedHashMap<String, Object>();
    result.put("metric", metric);
    result.put("from", from);
    result.put("to", to);
    result.put("bucket", step);
    switch (metric) {
      case "online" -> online(result, from, to, step);
      case "players" -> players(result, from, to);
      case "performance" -> performance(result, from, to, step);
      case "plugins" -> plugins(result, from, to, step);
      case "moderation" -> moderation(result, from, to, step);
      case "chat" -> chat(result, from, to, step);
      default -> security(result, from, to, step);
    }
    return result;
  }

  private void online(Map<String, Object> out, long from, long to, long step) throws SQLException {
    var points = new ArrayList<Map<String, Object>>();
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT (at/?)*? AS b, AVG(online), MAX(online) FROM server_online_samples"
                + " WHERE at>=? AND at<=? GROUP BY b ORDER BY b")) {
      q.setLong(1, step);
      q.setLong(2, step);
      q.setLong(3, from);
      q.setLong(4, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next())
          points.add(point(rows.getLong(1), "avg", round1(rows.getDouble(2)), "max", rows.getInt(3)));
      }
    }
    out.put("points", points);
    var summary = new LinkedHashMap<String, Object>();
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT COUNT(*), MAX(online), AVG(online) FROM server_online_samples WHERE at>=? AND at<=?")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        if (rows.next() && rows.getInt(1) > 0) {
          summary.put("samples", rows.getInt(1));
          summary.put("peak", rows.getInt(2));
          summary.put("average", round1(rows.getDouble(3)));
        }
      }
    }
    out.put("summary", summary);
    // Тепловая карта «день недели × час» по тем же измерениям (UTC; 0 = понедельник).
    var heat = new double[7][24];
    var counts = new int[7][24];
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT at, online FROM server_online_samples WHERE at>=? AND at<=?")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next()) {
          var time = Instant.ofEpochSecond(rows.getLong(1)).atZone(ZoneOffset.UTC);
          int day = time.getDayOfWeek().getValue() - 1;
          heat[day][time.getHour()] += rows.getInt(2);
          counts[day][time.getHour()]++;
        }
      }
    }
    var grid = new ArrayList<List<Double>>();
    for (int day = 0; day < 7; day++) {
      var row = new ArrayList<Double>();
      for (int hour = 0; hour < 24; hour++)
        row.add(counts[day][hour] == 0 ? null : round1(heat[day][hour] / counts[day][hour]));
      grid.add(row);
    }
    out.put("heatmap", grid);
  }

  private void players(Map<String, Object> out, long from, long to) throws SQLException {
    String fromKey = Instant.ofEpochSecond(from).atZone(ZoneOffset.UTC).toLocalDate().toString();
    String toKey = Instant.ofEpochSecond(to).atZone(ZoneOffset.UTC).toLocalDate().toString();
    var points = new ArrayList<Map<String, Object>>();
    long logins = 0, fresh = 0, sessions = 0, minutes = 0;
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT date_key, unique_players, new_players, peak_online, total_playtime_minutes,"
                + " sessions_count FROM server_analytics_daily WHERE date_key>=? AND date_key<=?"
                + " ORDER BY date_key")) {
      q.setString(1, fromKey);
      q.setString(2, toKey);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next()) {
          long day =
              java.time.LocalDate.parse(rows.getString(1)).atStartOfDay(ZoneOffset.UTC).toEpochSecond();
          // unique_players накапливается при каждом входе: это число входов, не уникальных игроков.
          points.add(
              point(
                  day,
                  "logins", rows.getInt(2),
                  "newPlayers", rows.getInt(3),
                  "peak", rows.getInt(4),
                  "playtimeMinutes", rows.getInt(5),
                  "sessions", rows.getInt(6)));
          logins += rows.getInt(2);
          fresh += rows.getInt(3);
          minutes += rows.getInt(5);
          sessions += rows.getInt(6);
        }
      }
    }
    out.put("points", points);
    var summary = new LinkedHashMap<String, Object>();
    summary.put("logins", logins);
    summary.put("newPlayers", fresh);
    summary.put("sessions", sessions);
    summary.put("avgSessionMinutes", sessions == 0 ? 0 : round1((double) minutes / sessions));
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT COUNT(*) FROM server_player_stats WHERE last_seen_at>=? AND last_seen_at<=?")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        summary.put("activePlayers", rows.next() ? rows.getInt(1) : 0);
      }
    }
    out.put("summary", summary);
    // Распределение наигранного времени (все игроки): подписи и числа вместе, чтобы фронт не гадал границы.
    long[] edges = {3600, 5 * 3600, 20 * 3600, 100 * 3600};
    String[] labels = {"до 1 ч", "1–5 ч", "5–20 ч", "20–100 ч", "100 ч и больше"};
    long[] counts = new long[labels.length];
    try (PreparedStatement q =
            connection.prepareStatement("SELECT total_playtime_seconds FROM server_player_stats");
        ResultSet rows = q.executeQuery()) {
      while (rows.next()) {
        long value = rows.getLong(1);
        int slot = 0;
        while (slot < edges.length && value >= edges[slot]) slot++;
        counts[slot]++;
      }
    }
    var distribution = new ArrayList<Map<String, Object>>();
    for (int i = 0; i < labels.length; i++) distribution.add(point(0, "label", labels[i], "count", counts[i]));
    out.put("distribution", distribution);
  }

  private void performance(Map<String, Object> out, long from, long to, long step) throws SQLException {
    var points = new ArrayList<Map<String, Object>>();
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT (at/?)*? AS b, AVG(tps), MIN(tps), AVG(mspt), MAX(mem_used_mb) FROM"
                + " server_perf_samples WHERE at>=? AND at<=? GROUP BY b ORDER BY b")) {
      q.setLong(1, step);
      q.setLong(2, step);
      q.setLong(3, from);
      q.setLong(4, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next())
          points.add(
              point(
                  rows.getLong(1),
                  "tps", round1(rows.getDouble(2)),
                  "tpsMin", round1(rows.getDouble(3)),
                  "mspt", round1(rows.getDouble(4)),
                  "memoryMb", rows.getInt(5)));
      }
    }
    out.put("points", points);
    var summary = new LinkedHashMap<String, Object>();
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT COUNT(*), AVG(tps), MIN(tps), AVG(mspt), MAX(mem_used_mb), MIN(at) FROM"
                + " server_perf_samples WHERE at>=? AND at<=?")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        if (rows.next() && rows.getInt(1) > 0) {
          summary.put("samples", rows.getInt(1));
          summary.put("tpsAverage", round1(rows.getDouble(2)));
          summary.put("tpsMin", round1(rows.getDouble(3)));
          summary.put("msptAverage", round1(rows.getDouble(4)));
          summary.put("memoryPeakMb", rows.getInt(5));
        }
      }
    }
    try (PreparedStatement q = connection.prepareStatement("SELECT MIN(at) FROM server_perf_samples");
        ResultSet rows = q.executeQuery()) {
      long first = rows.next() ? rows.getLong(1) : 0;
      if (first > 0) summary.put("collectingSince", first);
    }
    out.put("summary", summary);
  }

  /** График идёт по самым тяжёлым плагинам, остальные складываются в «other». */
  private static final int CHART_PLUGINS = 3;

  /** Мс тика = мс за замер / тики замера: замеры идут раз в PERIOD_TICKS тиков. */
  private void plugins(Map<String, Object> out, long from, long to, long step) throws SQLException {
    var totals = new ArrayList<Map<String, Object>>();
    long samples = 0;
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT COUNT(DISTINCT at) FROM server_plugin_ticks WHERE at>=? AND at<=?")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        if (rows.next()) samples = rows.getLong(1);
      }
    }
    double allTicks = samples * (double) PluginTickSampler.PERIOD_TICKS;
    // SQLite takes the bare columns from the row that holds MAX(at): the newest worst call.
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT plugin, SUM(ms), SUM(calls), max_ms, worst, MAX(at) FROM server_plugin_ticks"
                + " WHERE at>=? AND at<=? GROUP BY plugin ORDER BY SUM(ms) DESC")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next()) {
          var row = new LinkedHashMap<String, Object>();
          row.put("plugin", rows.getString(1));
          row.put("msPerTick", round3(rows.getDouble(2) / allTicks));
          row.put("calls", rows.getLong(3));
          row.put("maxMs", round1(rows.getDouble(4)));
          row.put("worst", rows.getString(5));
          totals.add(row);
        }
      }
    }
    var charted = new ArrayList<String>();
    totals.stream().limit(CHART_PLUGINS).forEach(row -> charted.add((String) row.get("plugin")));
    var sums = new TreeMap<Long, double[]>();
    var counts = new TreeMap<Long, java.util.Set<Long>>();
    try (PreparedStatement q =
        connection.prepareStatement(
            "SELECT at, plugin, ms FROM server_plugin_ticks WHERE at>=? AND at<=?")) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next()) {
          long at = rows.getLong(1);
          long bucket = at / step * step;
          int index = charted.indexOf(rows.getString(2));
          sums.computeIfAbsent(bucket, k -> new double[CHART_PLUGINS + 1])[
                  index < 0 ? CHART_PLUGINS : index] +=
              rows.getDouble(3);
          counts.computeIfAbsent(bucket, k -> new java.util.HashSet<>()).add(at);
        }
      }
    }
    var points = new ArrayList<Map<String, Object>>();
    sums.forEach(
        (bucket, values) -> {
          double ticks = counts.get(bucket).size() * (double) PluginTickSampler.PERIOD_TICKS;
          var point = new LinkedHashMap<String, Object>();
          point.put("t", bucket);
          for (int i = 0; i < charted.size(); i++) point.put("p" + i, round3(values[i] / ticks));
          point.put("other", round3(values[CHART_PLUGINS] / ticks));
          points.add(point);
        });
    out.put("points", points);
    out.put("charted", charted);
    out.put("plugins", totals);
    var summary = new LinkedHashMap<String, Object>();
    summary.put("samples", samples);
    out.put("summary", summary);
  }

  private static double round3(double value) {
    return Math.round(value * 1000) / 1000.0;
  }

  private void moderation(Map<String, Object> out, long from, long to, long step) throws SQLException {
    var buckets = new TreeMap<Long, Map<String, Object>>();
    long bans = collect(buckets, "SELECT (created_at/?)*? AS b, COUNT(*) FROM web_bans WHERE created_at>=? AND created_at<=? GROUP BY b",
        from, to, step, "bans");
    long reports = collect(buckets, "SELECT (created_at/?)*? AS b, COUNT(*) FROM player_reports WHERE created_at>=? AND created_at<=? GROUP BY b",
        from, to, step, "reports");
    out.put("points", fill(buckets, "bans", "reports"));
    var summary = new LinkedHashMap<String, Object>();
    summary.put("bans", bans);
    summary.put("reports", reports);
    out.put("summary", summary);
    out.put("top", top(
        "SELECT rule_reason, COUNT(*) AS n FROM web_bans WHERE created_at>=? AND created_at<=? GROUP BY rule_reason ORDER BY n DESC LIMIT 8",
        from, to));
  }

  private void chat(Map<String, Object> out, long from, long to, long step) throws SQLException {
    var buckets = new TreeMap<Long, Map<String, Object>>();
    long messages = collect(buckets, "SELECT (timestamp/?)*? AS b, COUNT(*) FROM server_chat_logs WHERE timestamp>=? AND timestamp<=? GROUP BY b",
        from, to, step, "messages");
    out.put("points", fill(buckets, "messages"));
    var summary = new LinkedHashMap<String, Object>();
    summary.put("messages", messages);
    out.put("summary", summary);
    out.put("top", top(
        "SELECT player_name, COUNT(*) AS n FROM server_chat_logs WHERE timestamp>=? AND timestamp<=? GROUP BY player_name ORDER BY n DESC LIMIT 8",
        from, to));
    var commands = new ArrayList<Map<String, Object>>();
    try (PreparedStatement q =
            connection.prepareStatement(
                "SELECT command_name, execution_count FROM server_command_stats ORDER BY execution_count DESC LIMIT 8");
        ResultSet rows = q.executeQuery()) {
      while (rows.next()) commands.add(point(0, "label", "/" + rows.getString(1), "count", rows.getLong(2)));
    }
    out.put("commands", commands);
  }

  private void security(Map<String, Object> out, long from, long to, long step) throws SQLException {
    var buckets = new TreeMap<Long, Map<String, Object>>();
    long events = collect(buckets, "SELECT (timestamp/?)*? AS b, COUNT(*) FROM web_logs WHERE timestamp>=? AND timestamp<=? GROUP BY b",
        from, to, step, "events");
    long auth = collect(buckets, "SELECT (timestamp/?)*? AS b, COUNT(*) FROM web_logs WHERE timestamp>=? AND timestamp<=? AND " + AUTH_FILTER + " GROUP BY b",
        from, to, step, "auth");
    out.put("points", fill(buckets, "events", "auth"));
    var summary = new LinkedHashMap<String, Object>();
    summary.put("events", events);
    summary.put("auth", auth);
    out.put("summary", summary);
    out.put("top", top(
        "SELECT actor, COUNT(*) AS n FROM web_logs WHERE timestamp>=? AND timestamp<=? GROUP BY actor ORDER BY n DESC LIMIT 8",
        from, to));
  }

  private long collect(
      TreeMap<Long, Map<String, Object>> buckets, String sql, long from, long to, long step, String key)
      throws SQLException {
    long total = 0;
    try (PreparedStatement q = connection.prepareStatement(sql)) {
      q.setLong(1, step);
      q.setLong(2, step);
      q.setLong(3, from);
      q.setLong(4, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next()) {
          long count = rows.getLong(2);
          buckets.computeIfAbsent(rows.getLong(1), t -> point(t)).put(key, count);
          total += count;
        }
      }
    }
    return total;
  }

  private List<Map<String, Object>> top(String sql, long from, long to) throws SQLException {
    var rowsOut = new ArrayList<Map<String, Object>>();
    try (PreparedStatement q = connection.prepareStatement(sql)) {
      q.setLong(1, from);
      q.setLong(2, to);
      try (ResultSet rows = q.executeQuery()) {
        while (rows.next())
          rowsOut.add(point(0, "label", String.valueOf(rows.getString(1)), "count", rows.getLong(2)));
      }
    }
    return rowsOut;
  }

  private static List<Map<String, Object>> fill(TreeMap<Long, Map<String, Object>> buckets, String... keys) {
    var out = new ArrayList<Map<String, Object>>();
    for (var entry : buckets.values()) {
      for (String key : keys) entry.putIfAbsent(key, 0L);
      out.add(entry);
    }
    return out;
  }

  private static Map<String, Object> point(long t, Object... pairs) {
    var map = new LinkedHashMap<String, Object>();
    map.put("t", t);
    for (int i = 0; i + 1 < pairs.length; i += 2) map.put((String) pairs[i], pairs[i + 1]);
    return map;
  }

  private static double round1(double value) {
    return Math.round(value * 10.0) / 10.0;
  }
}
