package me.lovelace.loveWebAdmin.managers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PluginTickSamplerTest {
  private List<Map<String, Object>> totals = List.of();

  private static Map<String, Object> row(long nanos, long calls) {
    return Map.of(
        "plugin", "A", "taskNanos", nanos, "taskCalls", calls, "eventNanos", 0L, "eventCalls", 0L,
        "maxNanos", 5_000_000L, "worst", "Task");
  }

  @Test
  void reportsOnlyWhatWasSpentSinceThePreviousSample() {
    var sampler = new PluginTickSampler(() -> totals);
    totals = List.of(row(1_000_000_000L, 10));
    assertTrue(sampler.sample().isEmpty()); // time before the panel started is not a period
    totals = List.of(row(1_250_000_000L, 25));
    var tick = sampler.sample().get(0);
    assertEquals(250.0, tick.ms());
    assertEquals(15, tick.calls());
    assertEquals(5.0, tick.maxMs());
    totals = List.of(row(1_250_000_000L, 25));
    assertTrue(sampler.sample().isEmpty()); // idle plugins get no row
    totals = List.of(row(4_000_000L, 2)); // the layer started over
    assertEquals(4.0, sampler.sample().get(0).ms());
  }

  @Test
  void isAbsentWithoutTheLayer() {
    assertNull(PluginTickSampler.fromLayer(getClass().getClassLoader()));
  }
}
