package me.lovelace.loveWebAdmin.database;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Map;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import org.bukkit.configuration.file.YamlConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class AnalyticsSeriesTest {
  LoveWebAdmin plugin;

  @BeforeEach
  void setup() {
    MockBukkit.mock();
    MockBukkit.createMockPlugin("LoveCore");
    MockBukkit.createMockPlugin("LoveEssential");
    var config = new YamlConfiguration();
    config.set("web.enabled", false);
    config.set("web.host", "127.0.0.1");
    plugin = MockBukkit.loadWithConfig(LoveWebAdmin.class, config);
  }

  @AfterEach
  void stop() {
    MockBukkit.unmock();
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> points(Map<String, Object> series) {
    return (List<Map<String, Object>>) series.get("points");
  }

  @Test
  void onlineSeriesGroupsSamplesIntoBuckets() {
    var db = plugin.getDatabaseManager();
    long base = 1_800_000_000L - (1_800_000_000L % 3600);
    db.recordOnlineSample(base + 10, 2);
    db.recordOnlineSample(base + 70, 6);
    db.recordOnlineSample(base + 3700, 4);
    var series = db.analyticsSeries("online", base, base + 7200, 3600);
    var rows = points(series);
    assertEquals(2, rows.size());
    assertEquals(4.0, rows.get(0).get("avg"));
    assertEquals(6, rows.get(0).get("max"));
    assertEquals(base + 3600, rows.get(1).get("t"));
    assertEquals(6, ((Map<?, ?>) series.get("summary")).get("peak"));
  }

  @Test
  void emptyRangesReturnEmptySeriesInsteadOfInventedValues() {
    var db = plugin.getDatabaseManager();
    for (var metric : AnalyticsSeries.METRICS) {
      var series = db.analyticsSeries(metric, 1000, 5000, 0);
      assertTrue(points(series).isEmpty(), metric);
    }
  }

  @Test
  void performanceSeriesKeepsMinimumTpsAndPeakMemory() {
    var db = plugin.getDatabaseManager();
    long base = 1_800_000_000L - (1_800_000_000L % 3600);
    db.recordPerfSample(base + 5, 20, 12, 900);
    db.recordPerfSample(base + 65, 14, 40, 1100);
    var series = db.analyticsSeries("performance", base, base + 3600, 3600);
    var row = points(series).get(0);
    assertEquals(17.0, row.get("tps"));
    assertEquals(14.0, row.get("tpsMin"));
    assertEquals(1100, row.get("memoryMb"));
    assertEquals(2, ((Map<?, ?>) series.get("summary")).get("samples"));
  }

  @Test
  void pluginSeriesDividesByTicksAndKeepsTheNewestWorstCall() {
    var db = plugin.getDatabaseManager();
    long base = 1_800_000_000L - (1_800_000_000L % 3600);
    db.recordPluginTicks(base + 5, List.of(tick("A", 1200, 3), tick("B", 600, 2)));
    db.recordPluginTicks(base + 65, List.of(tick("A", 3600, 9)));
    var series = db.analyticsSeries("plugins", base, base + 3600, 3600);
    var plugins = (List<?>) series.get("plugins");
    var first = (Map<?, ?>) plugins.get(0);
    assertEquals("A", first.get("plugin"));
    assertEquals(2.0, first.get("msPerTick")); // 4800 ms over two periods of 1200 ticks
    assertEquals(9.0, first.get("maxMs"));
    assertEquals(0.25, ((Map<?, ?>) plugins.get(1)).get("msPerTick"));
    assertEquals(2.0, points(series).get(0).get("p0"));
  }

  private static me.lovelace.loveWebAdmin.managers.PluginTickSampler.PluginTick tick(
      String plugin, double ms, double maxMs) {
    return new me.lovelace.loveWebAdmin.managers.PluginTickSampler.PluginTick(plugin, ms, 1, maxMs, "x");
  }

  @Test
  void chatSeriesCountsMessagesAndRanksSpeakers() {
    var db = plugin.getDatabaseManager();
    long now = System.currentTimeMillis() / 1000;
    db.saveChatLog("Ada", java.util.UUID.randomUUID().toString(), "привет");
    db.saveChatLog("Ada", java.util.UUID.randomUUID().toString(), "ещё");
    var series = db.analyticsSeries("chat", now - 3600, now + 3600, 3600);
    assertEquals(2L, ((Map<?, ?>) series.get("summary")).get("messages"));
    var top = (List<?>) series.get("top");
    assertEquals("Ada", ((Map<?, ?>) top.get(0)).get("label"));
  }

  @Test
  void rejectsUnknownMetricAndInvertedRange() {
    var db = plugin.getDatabaseManager();
    assertThrows(IllegalArgumentException.class, () -> db.analyticsSeries("drop", 1, 100, 0));
    assertThrows(IllegalArgumentException.class, () -> db.analyticsSeries("online", 100, 100, 0));
    assertThrows(
        IllegalArgumentException.class,
        () -> db.analyticsSeries("online", 1, 1 + 400L * 86400, 0));
  }

  @Test
  void millisecondTimestampsAreAcceptedFromOldClients() {
    assertEquals(1_800_000_000L, AnalyticsSeries.toSeconds(1_800_000_000_000L));
    assertEquals(1_800_000_000L, AnalyticsSeries.toSeconds(1_800_000_000L));
  }
}
