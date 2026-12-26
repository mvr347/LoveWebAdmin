import { state } from "../state.js";
import { CONTENT_KINDS } from "../core/content-model.js";
import { esc, hasPerm } from "./ui.js";
// Подразделы: лежат в боковом меню под своим разделом, а каждый открывается как обычная страница.
// Маршрут подраздела — «раздел:подраздел» (navigateTo("anticheat:wave"), адрес #section=anticheat&tab=wave).
// На телефоне и при свёрнутом меню вместо него работает выпадающий список над страницей.

const contentIntro = {
  contracts: "Разовые и повторяемые заказы для игроков",
  stories: "Задания из нескольких этапов с разговорами",
  achievements: "За что игрок получает достижение",
  marks: "Оформление рядом с именем игрока",
  joinquit: "Сообщения о входе и выходе игрока",
};

const REGISTRY = {
  anticheat: [
    { id: "stream", label: "Поток нарушений", intro: "Срабатывание — повод для проверки, а не доказательство чита.", allowed: () => hasPerm("VIEW_VESUVIO_ADVANCED") },
    { id: "wave", label: "Волна наказаний", intro: "Проверьте причины и сроки перед запуском." },
    { id: "suspects", label: "Наблюдение", title: "Наблюдение за игроками", intro: "Игроки, за которыми следят сотрудники или античит." },
    { id: "punishments", label: "Журнал наказаний", intro: "Последние решения античита." },
  ],
  "chat-filter": [
    { id: "words", label: "Слова", title: "Слова фильтра", intro: "Что закрашивать в чате, а что пропускать." },
    { id: "check", label: "Проверка текста", intro: "Как фильтр поступит с сообщением." },
    { id: "settings", label: "Настройки", title: "Настройки фильтра", intro: "Правила для чата и команд." },
  ],
  server: [
    { id: "players", label: "Список игроков", intro: "Досье и быстрые действия.", allowed: () => hasPerm("VIEW_PLAYERS") },
    { id: "console", label: "Консоль сервера", intro: "Вывод сервера и отправка команд.", allowed: () => hasPerm("EXECUTE_COMMANDS") },
    { id: "whitelist", label: "Вход и операторы", intro: "Кому можно заходить и у кого полный доступ.", allowed: () => hasPerm("MANAGE_WHITELIST") || hasPerm("MANAGE_OPERATORS") },
  ],
  content: Object.entries(CONTENT_KINDS).map(([id, label]) => ({ id, label, intro: contentIntro[id] || "" })),
  staff: [
    { id: "personnel", label: "Персонал", title: "Сотрудники", intro: "Сотрудники и приглашения в панель." },
    { id: "roles", label: "Роли", title: "Роли и права", intro: "Что разрешено каждой роли." },
  ],
  database: [
    { id: "online", label: "Онлайн", intro: "Сколько игроков на сервере и когда они играют." },
    { id: "players", label: "Игроки", intro: "Входы, новые игроки и время в игре." },
    { id: "performance", label: "Производительность", intro: "TPS, время тика и память." },
    { id: "moderation", label: "Модерация", intro: "Наказания и жалобы за период." },
    { id: "chat", label: "Чат", intro: "Сообщения и команды игроков." },
    { id: "security", label: "Безопасность", intro: "Входы и действия в панели." },
  ],
};

const CHEVRON = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"></path></svg>`;

export const subsectionsOf = (section) =>
  (REGISTRY[section] || []).filter((item) => !item.allowed || item.allowed());

/** Описание открытого подраздела: { id, label, title, intro } или null, если у раздела их нет. */
export function currentSubsection(section) {
  const items = subsectionsOf(section);
  const item = items.find((one) => one.id === state.activeSubsections?.[section]) || items[0];
  return item ? { ...item, title: item.title || item.label } : null;
}

export function routeOf(section) {
  const item = currentSubsection(section);
  return item ? `${section}:${item.id}` : section;
}

/** Без имени подраздела открывается первый; у контента с несохранёнными правками — тот, где они остались. */
export function rememberSubsection(section, id) {
  if (!REGISTRY[section]) return;
  const draft = section === "content" && state.contentEditorSession?.model?.dirty ? state.contentEditorSession.kind : null;
  (state.activeSubsections ||= {})[section] = id || draft || null;
}

export const routeHash = (section) => {
  const item = currentSubsection(section);
  return `#section=${encodeURIComponent(section)}${item ? `&tab=${encodeURIComponent(item.id)}` : ""}`;
};

/** Страница сама перешла в соседний подраздел (например, по карточке связи): меню и адрес должны это показать. */
export function syncSubsection(section, id) {
  if (currentSubsection(section)?.id === id) return;
  rememberSubsection(section, id);
  history.replaceState(history.state, "", routeHash(section));
  paintSubsections(section);
}

/** Пункт меню с раскрывающимися подразделами. Стрелка только раскрывает, название ещё и открывает раздел. */
export function renderNavBranch(section, label, tooltip) {
  const active = section === state.activeNavSection;
  const route = routeOf(section);
  const listId = `nav-branch-${section}`;
  return `<div class="nav-branch ${active ? "current" : ""}" data-nav-branch="${esc(section)}" data-open="${active}">
    <button type="button" class="nav-item nav-branch-trigger" data-nav="${esc(section)}" aria-expanded="${active}" aria-controls="${listId}" data-tooltip="${esc(tooltip)}">
      <span class="nav-label">${esc(label)}</span><span class="nav-branch-arrow" data-branch-arrow>${CHEVRON}</span>
    </button>
    <div class="nav-branch-content" id="${listId}"><div class="nav-branch-inner"><div class="nav-branch-list">
      ${subsectionsOf(section)
        .map((item) => {
          const to = `${section}:${item.id}`;
          const on = active && to === route;
          return `<button type="button" class="nav-item ${on ? "active" : ""}" data-nav="${esc(to)}" ${on ? 'aria-current="page"' : ""}><span class="nav-label">${esc(item.label)}</span><span class="nav-count" data-nav-count="${esc(to)}" hidden></span></button>`;
        })
        .join("")}
    </div></div></div>
  </div>`;
}

export function toggleBranch(branch, open = branch.dataset.open !== "true") {
  branch.dataset.open = String(open);
  branch.querySelector(".nav-branch-trigger")?.setAttribute("aria-expanded", String(open));
}

/** Число рядом с подразделом. Ноль не показываем. */
export function setSubsectionCount(route, value) {
  for (const badge of document.querySelectorAll(`[data-nav-count="${CSS.escape(route)}"]`)) {
    badge.hidden = !value;
    badge.textContent = value > 99 ? "99+" : String(value || "");
  }
}

export function paintSubsections(section) {
  const route = routeOf(section);
  for (const branch of document.querySelectorAll("#sidebar-nav [data-nav-branch]")) {
    const here = branch.dataset.navBranch === section;
    branch.classList.toggle("current", here);
    toggleBranch(branch, here);
    for (const item of branch.querySelectorAll(".nav-branch-list [data-nav]")) {
      const on = here && item.dataset.nav === route;
      item.classList.toggle("active", on);
      if (on) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    }
  }
  paintSwitch(section, route);
}

function setSwitchOpen(host, open) {
  host.dataset.open = String(open);
  host.querySelector(".subsection-switch-trigger")?.setAttribute("aria-expanded", String(open));
}

/** Разделы, чьё меню собирает кто-то другой: имя -> () => ({ items, active }). */
let extraSwitches = {};

function paintSwitch(section, route) {
  const host = document.getElementById("subsection-switch");
  if (!host) return;
  const outside = extraSwitches[section]?.();
  const items = outside?.items || subsectionsOf(section);
  if (outside) route = `${section}:${outside.active}`;
  host.hidden = items.length < 2;
  if (host.hidden) {
    host.dataset.section = "";
    return;
  }
  if (host.dataset.section !== section) {
    host.dataset.section = section;
    host.innerHTML = `<button type="button" class="subsection-switch-trigger" aria-expanded="false" aria-controls="subsection-switch-list"><span></span><span class="nav-branch-arrow">${CHEVRON}</span></button>
      <div class="nav-branch-content" id="subsection-switch-list"><div class="nav-branch-inner"><div class="nav-branch-list">${items
        .map((item) => `<button type="button" class="nav-item" data-switch-to="${esc(`${section}:${item.id}`)}"><span class="nav-label">${esc(item.label)}</span></button>`)
        .join("")}</div></div></div>`;
  }
  setSwitchOpen(host, false);
  host.querySelector(".subsection-switch-trigger > span").textContent = (outside ? items.find((item) => item.id === outside.active) || items[0] : currentSubsection(section)).label;
  for (const item of host.querySelectorAll("[data-switch-to]")) {
    const on = item.dataset.switchTo === route;
    item.classList.toggle("active", on);
    if (on) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }
}

let outsideInstalled = false;
export function installSubsectionSwitch(open, extra = {}) {
  extraSwitches = extra;
  const host = document.getElementById("subsection-switch");
  host?.addEventListener("click", (event) => {
    const item = event.target.closest("[data-switch-to]");
    if (item) {
      setSwitchOpen(host, false);
      open(item.dataset.switchTo);
    } else if (event.target.closest(".subsection-switch-trigger")) setSwitchOpen(host, host.dataset.open !== "true");
  });
  host?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || host.dataset.open !== "true") return;
    setSwitchOpen(host, false);
    host.querySelector(".subsection-switch-trigger").focus();
  });
  if (outsideInstalled) return;
  outsideInstalled = true;
  document.addEventListener("pointerdown", (event) => {
    const box = document.getElementById("subsection-switch");
    if (box?.dataset.open === "true" && !box.contains(event.target)) setSwitchOpen(box, false);
  });
}
