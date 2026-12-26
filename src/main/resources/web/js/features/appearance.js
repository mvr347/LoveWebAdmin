// Тема и дизайн панели: одна строка настроек для «Оформления» и для «Моих настроек».
import { state } from "../state.js";
import { DESIGNS, applyDesign, currentDesign } from "../core/design.js";
import { api, esc, renderSvgIcon, showToast } from "./ui.js";
import { applyUserTheme } from "./notifications.js";

/** Сохраняет только переданные поля поверх свежих настроек, чтобы не вернуть чужой старый выбор. */
export async function savePreferences(patch) {
  let current = {};
  try {
    current = typeof state.me.uiPreferences === "string" ? JSON.parse(state.me.uiPreferences) : state.me.uiPreferences || {};
  } catch {}
  const uiPreferences = { ...current, ...patch };
  state.me.uiPreferences = JSON.stringify(uiPreferences);
  await api("PUT", "/api/me/preferences", { uiPreferences });
}

const segment = (name, attribute, options, active) =>
  `<div class="setting-segment" role="group" aria-label="${name}">${options
    .map(({ id, label, icon = "" }) => `<button type="button" ${attribute}="${id}" class="${id === active ? "active" : ""}" aria-pressed="${id === active}">${icon} ${esc(label)}</button>`)
    .join("")}</div>`;

export function appearanceRows() {
  const theme = document.body.classList.contains("theme-light") ? "light" : "dark";
  const themes = [
    { id: "dark", label: "Тёмная", icon: renderSvgIcon("moon", "violet", 16) },
    { id: "light", label: "Светлая", icon: renderSvgIcon("sun", "yellow", 16) },
  ];
  return `<div class="setting-row"><span><b>Дизайн панели</b><small>«Хотбар»: кнопки с предметами и рамкой слота. «Блоки»: у каждого действия свой блок.</small></span>${segment("Дизайн панели", "data-design-choice", DESIGNS, currentDesign())}</div>
    <div class="setting-row"><span><b>Тема оформления</b><small>Цветовая схема панели.</small></span>${segment("Тема оформления", "data-theme-choice", themes, theme)}</div>`;
}

export function bindAppearance(host) {
  host.addEventListener("click", async (event) => {
    const button = event.target.closest?.("[data-design-choice],[data-theme-choice]");
    if (!button) return;
    const { designChoice: design, themeChoice: theme } = button.dataset;
    for (const other of button.parentElement.children) {
      other.classList.toggle("active", other === button);
      other.setAttribute("aria-pressed", String(other === button));
    }
    if (design) {
      applyDesign(design);
      try {
        state.browserStorage.setItem("wa_design", design);
      } catch {}
    } else applyUserTheme(theme);
    try {
      await savePreferences(design ? { design } : { theme });
    } catch (error) {
      showToast("Не сохранено", error.message, "error");
    }
  });
}
