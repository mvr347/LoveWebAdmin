package me.lovelace.loveWebAdmin.integration;

import java.util.*;

/** Shared production/test panel: the same three actions, with separate interaction namespaces. */
public final class DiscordPanelMessages {
  private DiscordPanelMessages() {}

  public static Map<String, Object> body(String prefix, boolean preview) {
    return body(prefix, preview, false);
  }

  /** {@code support} adds the fourth button; the test panel never offers it. */
  public static Map<String, Object> body(String prefix, boolean preview, boolean support) {
    var buttons = new ArrayList<Map<String, Object>>();
    buttons.add(button("Жалоба", preview ? prefix + "report" : prefix + "new:report"));
    buttons.add(button("Обжалование", preview ? prefix + "appeal" : prefix + "new:appeal"));
    if (support && !preview) buttons.add(button("Поддержка", prefix + "new:support"));
    var body =
        new LinkedHashMap<String, Object>(
            Map.of(
                "content",
                (preview ? "**[ТЕСТ] Обращения**" : "**Обращения**")
                    + "\n"
                    + "Сообщите о нарушении или обжалуйте наказание. Короткая форма видна только вам,"
                    + " дальше разговор идёт в отдельном закрытом канале."
                    + (preview ? "\nДействия изменяют только эту песочницу." : ""),
                "components",
                List.of(Map.of("type", 1, "components", buttons)),
                "allowed_mentions",
                Map.of("parse", List.of())));
    body.put(
        "embeds",
        List.of(
            Map.of(
                "title",
                preview ? "Тестовая приёмная" : "Приёмная сообщества",
                "description",
                "**Жалоба** — сообщить о нарушении.\n"
                    + "**Апелляция** — попросить пересмотреть наказание.\n"
                    + (support && !preview
                        ? "**Поддержка** — вопрос, ошибка или помощь, не связанные с наказанием.\n"
                        : "")
                    + "\nВаши формы не публикуются в общем канале. Закрытую переписку видят только"
                    + " участники и допущенные сотрудники. Ответы приходят вам в личные сообщения.",
                "color",
                DiscordCards.BLUE)));
    return body;
  }

  private static Map<String, Object> button(String text, String id) {
    return Map.of(
        "type",
        2,
        "style",
        text.equals("Поддержка") ? 2 : 1,
        "label",
        text,
        "custom_id",
        id,
        "emoji",
        Map.of(
            "name",
            text.equals("Поддержка") ? "🛟" : text.equals("Жалоба") ? "📝" : "⚖️"));
  }
}
