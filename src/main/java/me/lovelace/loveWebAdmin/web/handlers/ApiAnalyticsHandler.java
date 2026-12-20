package me.lovelace.loveWebAdmin.web.handlers;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.Permission;
import me.lovelace.loveWebAdmin.models.WebSession;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/**
 * SteamDB-style аналитика сервера:
 * GET /api/analytics/summary   — сводка посещений за месяц, новых игроков, среднее время, пиковый онлайн, график
 * GET /api/analytics/commands  — рейтинг самых популярных команд сервера
 * GET /api/analytics/series    — временной ряд для вкладки статистики (metric, from, to, bucket)
 */
public class ApiAnalyticsHandler extends ApiHandlerSupport {
    private record Snapshot(long at,Map<String,Object> data) {}
    private final Map<java.util.Set<Permission>,Snapshot> generalCache=new LinkedHashMap<>();
    private synchronized Map<String,Object> general(java.util.Set<Permission> rights) {
        var key=java.util.Set.copyOf(rights);long now=System.nanoTime();var cached=generalCache.get(key);
        if(cached!=null&&now-cached.at()<5_000_000_000L)return cached.data();
        var data=new me.lovelace.loveWebAdmin.managers.ServerStatisticsManager(plugin).statistics(rights);
        if(generalCache.size()>=16&&!generalCache.containsKey(key))generalCache.remove(generalCache.keySet().iterator().next());
        generalCache.put(key,new Snapshot(now,data));return data;
    }


    public ApiAnalyticsHandler(LoveWebAdmin plugin) {
        super(plugin);
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Optional<WebSession> sessionOpt = requirePermission(req, resp, Permission.VIEW_ANALYTICS);
        if (sessionOpt.isEmpty()) return;

        String pathInfo = req.getPathInfo();
        if (pathInfo == null || pathInfo.isEmpty() || "/".equals(pathInfo) || "/summary".equals(pathInfo)) {
            String period = req.getParameter("period");
            Long from = null, to = null;
            try {
                if (req.getParameter("from") != null) from = Long.parseLong(req.getParameter("from"));
                if (req.getParameter("to") != null) to = Long.parseLong(req.getParameter("to"));
            } catch (Exception ignored) {}

            Map<String, Object> data = plugin.getDatabaseManager().getMonthlyAnalytics();
            data.putAll(plugin.getDatabaseManager().getPeriodDatabaseStats(period != null ? period : "today", from, to));
            data.putAll(plugin.main().call(()->Map.of("currentOnline",plugin.getServer().getOnlinePlayers().size(),"maxPlayers",plugin.getServer().getMaxPlayers())).join());
            data.put("uptime", plugin.getUptimeSeconds());
            sendSuccess(resp, data);
            return;
        }

        if ("/general".equals(pathInfo)) {
            var rights=currentPermissions(sessionOpt.get());
            sendSuccess(resp,general(rights));
            return;
        }

        if ("/series".equals(pathInfo)) {
            String metric = req.getParameter("metric");
            long now = System.currentTimeMillis() / 1000;
            long to = parseLongOrDefault(req.getParameter("to"), now);
            long from = parseLongOrDefault(req.getParameter("from"), to - 86400L);
            long bucket = parseLongOrDefault(req.getParameter("bucket"), 0);
            try {
                sendSuccess(resp, plugin.getDatabaseManager().analyticsSeries(metric == null ? "" : metric, from, to, bucket));
            } catch (IllegalArgumentException e) {
                sendError(resp, 400, e.getMessage());
            }
            return;
        }

        if ("/commands".equals(pathInfo)) {
            int limit = parseIntOrDefault(req.getParameter("limit"), 15);
            var commands = plugin.getDatabaseManager().getTopCommands(limit);
            sendSuccess(resp, commands);
            return;
        }

        if ("/top-players".equals(pathInfo)) {
            int limit = parseIntOrDefault(req.getParameter("limit"), 20);
            var top = plugin.getDatabaseManager().getTopPlaytimePlayers(limit);
            sendSuccess(resp, top);
            return;
        }

        sendError(resp, 404, "Не найдено");
    }

    private static long parseLongOrDefault(String value, long fallback) {
        if (value == null || value.isBlank()) return fallback;
        try { return Long.parseLong(value.trim()); } catch (NumberFormatException e) { return fallback; }
    }
}
