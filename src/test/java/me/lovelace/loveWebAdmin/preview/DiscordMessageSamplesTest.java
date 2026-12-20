package me.lovelace.loveWebAdmin.preview;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class DiscordMessageSamplesTest {
  @SuppressWarnings("unchecked")
  private static List<String> labels(Map<String, Object> message) {
    var labels = new java.util.ArrayList<String>();
    for (var row : (List<Map<String, Object>>) message.get("components"))
      for (var button : (List<Map<String, Object>>) row.get("components"))
        labels.add(String.valueOf(button.get("label")));
    return labels;
  }

  @Test
  @SuppressWarnings("unchecked")
  void theSamplesAreTheRealMessagesWithTheirJson() {
    var samples = DiscordMessageSamples.all();
    assertEquals(List.of("panel", "panel-test", "dm-notice"), samples.stream().map(s -> s.get("id")).toList());
    var panel = (Map<String, Object>) samples.get(0).get("message");
    assertEquals(List.of("Жалоба", "Обжалование", "Поддержка"), labels(panel));
    var dm = (Map<String, Object>) samples.get(2).get("message");
    assertEquals(List.of("Прочитано"), labels(dm));
    for (var sample : samples) assertTrue(sample.get("json").toString().contains("components"));
  }
}
