package me.lovelace.loveWebAdmin.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class DiscordEphemeralTest {
  @Test
  void onlyNoticesWithoutControlsExpire() {
    assertEquals(
        5,
        DiscordEphemeral.lifetime(
            Map.of("content", "Нужны действующие права сотрудника и подтверждённый аккаунт")));
    assertEquals(30, DiscordEphemeral.lifetime(Map.of("content", "Обращение доступно: <#123>")));
    assertEquals(0, DiscordEphemeral.lifetime(Map.of("content", "Меню", "components", List.of("row"))));
    assertEquals(0, DiscordEphemeral.lifetime(Map.of("content", "x".repeat(500))));
  }
}
