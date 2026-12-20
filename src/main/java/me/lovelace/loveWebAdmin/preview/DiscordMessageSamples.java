package me.lovelace.loveWebAdmin.preview;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import me.lovelace.loveWebAdmin.integration.DiscordPanelMessages;
import me.lovelace.loveWebAdmin.integration.LoveCoreDiscordBridge;
import me.lovelace.loveWebAdmin.utils.JsonUtils;

/**
 * The messages the bot posts, built by the same code as the real ones and never sent: the check
 * center draws them as Discord would and shows their raw JSON.
 */
public final class DiscordMessageSamples {
  private DiscordMessageSamples() {}

  public static List<Map<String, Object>> all() {
    return List.of(
        sample(
            "panel",
            "Панель обращений в общем канале",
            DiscordPanelMessages.body("lwa:desk:", false, true)),
        sample(
            "panel-test",
            "Тестовая панель (Центр проверок)",
            DiscordPanelMessages.body("test:", true)),
        sample(
            "dm-notice",
            "Личное уведомление игроку",
            JsonUtils.parseObject(
                LoveCoreDiscordBridge.withReadButton(
                    JsonUtils.toJson(
                        Map.of(
                            "content",
                            "**Ответ по обращению №12**\nСотрудник ответил в закрытом канале.",
                            "allowed_mentions",
                            Map.of("parse", List.of())))))));
  }

  private static Map<String, Object> sample(String id, String title, Map<String, Object> body) {
    var item = new LinkedHashMap<String, Object>();
    item.put("id", id);
    item.put("title", title);
    item.put("message", body);
    item.put("json", JsonUtils.toJson(body));
    return item;
  }
}
