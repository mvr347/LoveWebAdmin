// Each live check is explicit; reading status never sends a message.
export function installDiscordLab(host, { server, request, fail }) {
  const section = document.createElement("section");
  section.className = "discord-lab";
  section.innerHTML = `<h3>Проверки Discord</h3><p>Проверка механизма использует подменённый транспорт. Остальные проверки обращаются к настоящему боту только в отдельной тестовой категории. Кнопки и ответ игрока подтверждаются реальным нажатием и сообщением.</p><p data-config role="status"></p><div class="row" data-actions></div><div data-results></div>`;
  host.append(section);
  const config = section.querySelector("[data-config]"),
    results = section.querySelector("[data-results]");
  function render(data) {
    if ("configured" in data)
      config.textContent =
        `${data.botAvailable ? "Бот доступен" : "Бот недоступен"} · ${data.configured ? `Канал: ${data.channelId}. Тестировщиков: ${data.recipientCount}` : "Настройте preview.discord: category-id, channel-id и allowed-user-ids"}` +
        (data.problems?.length ? ". " + data.problems.join("; ") : "");
    results.replaceChildren();
    for (const check of [...(data.models || []), ...(data.results || [])]) {
      const row = document.createElement("p");
      const state = check.state || (check.passed ? "PASS" : "FAIL");
      row.textContent = `${{ PASS: "✓", FAIL: "✗", WAITING: "⏳", BLOCKED: "○" }[state] || "○"} ${check.name} · ${check.mode === "TRANSPORT_MODEL" ? "Подменённый транспорт" : "Настоящий Discord"} · ${check.detail}`;
      results.append(row);
    }
    for (const item of data.messages || [])
      if (["UNCERTAIN", "FAILED"].includes(item.state)) {
        const row = document.createElement("p");
        row.textContent = `${item.state === "UNCERTAIN" ? "Нужна ручная сверка" : "Отправка отклонена"}: ${item.error}. Не удаляйте сохранённое состояние без проверки канала.`;
        results.append(row);
      }
  }
  for (const [action, text] of [
    ["status", "Обновить результаты"],
    ["model", "Проверить механизм без отправки"],
    ["diagnose", "Проверить подключение и канал"],
    ["panel", "Опубликовать тестовые кнопки"],
    ["dm", "Отправить тестовые ЛС"],
    ["roundtrip", "Проверить канал, изображение и архив"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.onclick = async () => {
      if (!server()) {
        config.textContent =
          "Переключитесь в «Серверный Preview». Локальная модель не проверяет подключение бота и не отправляет сообщения.";
        return;
      }
      for (const other of section.querySelectorAll("button"))
        other.disabled = true;
      try {
        const data = await request(
          action === "status" ? "GET" : "POST",
          action === "status" ? "/api/discord-lab" : "/api/discord-lab/run",
          action === "status" ? undefined : { action },
        );
        render(data);
      } catch (error) {
        config.textContent = error.message;
        fail(error);
      } finally {
        for (const other of section.querySelectorAll("button"))
          other.disabled = false;
      }
    };
    section.querySelector("[data-actions]").append(button);
  }
  installMessagePreview(section, { server, request, fail, config });
  config.textContent = server()
    ? "Обновите результаты для проверки настроек. Публикация и ЛС запускаются отдельными кнопками."
    : "Сейчас локальный режим. Для проверок транспорта и настоящего Discord создайте серверную песочницу.";
}

// The bot's messages as Discord draws them, built by the server from the same code as the real
// ones and never sent. Only text nodes are written: nothing from a message is parsed as HTML.
function installMessagePreview(section, { server, request, fail, config }) {
  const box = document.createElement("div");
  box.className = "dl-preview";
  const open = document.createElement("button");
  open.type = "button";
  open.textContent = "Показать сообщения бота";
  open.onclick = async () => {
    if (!server()) {
      config.textContent =
        "Предпросмотр сообщений строит сервер: переключитесь в «Серверный Preview».";
      return;
    }
    open.disabled = true;
    try {
      const items = await request("GET", "/api/discord-lab/messages");
      box.replaceChildren(...items.map(renderSample));
    } catch (error) {
      config.textContent = error.message;
      fail(error);
    } finally {
      open.disabled = false;
    }
  };
  section.querySelector("[data-actions]").append(open);
  section.append(box);
}

function richText(parent, text) {
  text.split("\n").forEach((line, index, lines) => {
    line.split("**").forEach((part, i) => {
      if (!part) return;
      const node = document.createElement(i % 2 ? "strong" : "span");
      node.textContent = part;
      parent.append(node);
    });
    if (index < lines.length - 1) parent.append(document.createElement("br"));
  });
}

function renderSample(sample) {
  const card = document.createElement("article");
  card.className = "dl-sample";
  const title = document.createElement("h4");
  title.textContent = sample.title;
  const message = document.createElement("div");
  message.className = "dl-message";
  const body = sample.message || {};
  if (body.content) {
    const content = document.createElement("p");
    richText(content, String(body.content));
    message.append(content);
  }
  for (const embed of body.embeds || []) {
    const box = document.createElement("div");
    box.className = "dl-embed";
    box.style.borderLeftColor = `#${Number(embed.color || 0x5865f2).toString(16).padStart(6, "0")}`;
    if (embed.title) {
      const heading = document.createElement("strong");
      heading.textContent = embed.title;
      box.append(heading);
    }
    if (embed.description) {
      const text = document.createElement("p");
      richText(text, String(embed.description));
      box.append(text);
    }
    message.append(box);
  }
  for (const row of body.components || []) {
    const line = document.createElement("div");
    line.className = "dl-buttons";
    for (const component of row.components || []) {
      const button = document.createElement("span");
      button.className = `dl-button dl-style-${component.style || 1}`;
      button.textContent = component.label || component.custom_id || "";
      line.append(button);
    }
    message.append(line);
  }
  const raw = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Сырой JSON";
  const code = document.createElement("pre");
  try {
    code.textContent = JSON.stringify(JSON.parse(sample.json), null, 2);
  } catch {
    code.textContent = String(sample.json);
  }
  raw.append(summary, code);
  card.append(title, message, raw);
  return card;
}
