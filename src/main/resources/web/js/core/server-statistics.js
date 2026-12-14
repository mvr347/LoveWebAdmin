import { api, esc, fmtTime } from "../features/ui.js";

export async function renderServerStatistics(host) {
  const request = {};
  host.statisticsRequest = request;
  host.textContent = "Загружаем общую статистику сервера…";
  try {
    const data = await api("GET", "/api/analytics/general");
    if (!host.isConnected || host.statisticsRequest !== request) return;
    host.innerHTML = `<div class="server-statistics-grid">${(
      data.sections || []
    )
      .map(
        (section) =>
          `<section class="server-statistics-section" data-stat-section="${esc(section.id)}">
            <div class="server-stat-head">
              <h3>${esc(section.title)}</h3>
              <span class="stat-source">${section.observedAt ? esc(fmtTime(section.observedAt)) : "Актуально"}${section.stale ? " · снимок" : ""}</span>
            </div>
            ${section.reason ? `<p class="muted" style="margin:8px 0 0;font-size:12.5px;">Данные пока недоступны</p>` : ""}
            <dl class="server-stat-list">${Object.entries(section.fields || {})
              .map(
                ([label, value]) =>
                  `<div class="server-stat-row"><dt>${esc(label)}</dt><dd>${esc(label === "Время измерения" ? fmtTime(value) : format(value))}</dd></div>`,
              )
              .join("")}</dl>
            ${!section.available ? '<p class="muted" style="margin:8px 0 0;font-size:12.5px;">Нет данных</p>' : ""}
          </section>`,
      )
      .join("")}</div>`;
  } catch (error) {
    if (host.isConnected && host.statisticsRequest === request)
      host.textContent =
        "Не удалось загрузить общую статистику: " + error.message;
  }
}
function format(value) {
  if (value === null || value === undefined) return "Нет данных";
  if (typeof value === "boolean") return value ? "Да" : "Нет";
  if (typeof value === "number")
    return Number.isFinite(value)
      ? value.toLocaleString("ru-RU")
      : "Нет данных";
  return typeof value === "string" ? value : "Нет данных";
}
