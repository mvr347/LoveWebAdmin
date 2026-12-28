import { api, esc, fmtDuration } from "./ui.js";

/** Раздел «Ядро»: только просмотр. Секреты из soulshale.toml убирает сервер. */
export async function renderServerCoreTab(container) {
  container.innerHTML = `<p class="muted">Загрузка…</p>`;
  let data;
  try {
    data = await api("GET", "/api/core");
  } catch (error) {
    container.innerHTML = `<p class="muted" role="alert">${esc(error.message || "Не удалось получить сведения о ядре")}</p>`;
    return;
  }
  const facts = [
    ["Ядро", data.soulshale ? "Soulshale (Rust)" : data.name],
    ["Версия Minecraft", data.minecraft],
    ["Сборка", data.version],
    ["Java для плагинов", data.java],
    ["Работает", fmtDuration(data.uptime)],
    ["TPS", data.tps],
    ["Время тика", `${data.mspt} мс`],
    ["Память плагинов", data.maxMb ? `${data.usedMb} из ${data.maxMb} МБ` : "—"],
  ];
  const config = data.config || {};
  const notice = !config.present
    ? "Файл soulshale.toml не найден: сервер работает не на Soulshale или запущен из другой папки."
    : config.tooLarge ? "Файл soulshale.toml слишком большой для просмотра." : "";
  container.innerHTML = `
    <section class="reference-panel">
      <div class="reference-panel-head"><h3>Сейчас</h3><button type="button" class="secondary btn-sm" data-core-refresh>Обновить</button></div>
      <dl class="core-facts">${facts.map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${esc(value ?? "—")}</dd></div>`).join("")}</dl>
    </section>
    <section class="reference-panel">
      <div class="reference-panel-head"><h3>soulshale.toml</h3><span class="muted">Пароли и ключи скрыты</span></div>
      ${notice
        ? `<p class="muted core-notice">${esc(notice)}</p>`
        : `<div class="reference-search"><input type="search" data-core-search placeholder="Найти настройку" aria-label="Найти настройку"></div><pre class="core-config" tabindex="0"></pre>`}
    </section>`;
  container.querySelector("[data-core-refresh]").addEventListener("click", () => renderServerCoreTab(container));
  const view = container.querySelector(".core-config");
  if (!view) return;
  const lines = String(config.text || "").split("\n");
  const show = (query) => {
    const needle = query.trim().toLowerCase();
    let table = "";
    const found = [];
    for (const line of lines) {
      if (line.trim().startsWith("[")) table = line.trim();
      if (!needle) found.push(line);
      else if (line.toLowerCase().includes(needle)) {
        // The table header tells which section the setting belongs to.
        if (table && table !== line.trim() && !found.includes(table)) found.push(table);
        found.push(line);
      }
    }
    view.textContent = found.join("\n") || "Ничего не найдено";
  };
  container.querySelector("[data-core-search]").addEventListener("input", (event) => show(event.target.value));
  show("");
}
