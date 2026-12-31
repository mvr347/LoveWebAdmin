// Дизайн панели: «Базовый» и «Кубический» (блоки и хотбар вместе). Вид целиком в minecraft.css, здесь только разметка для него:
// какой блок или предмет подходит кнопке, предмет у заголовка раздела и полоса опыта.
export const DESIGNS = [
  { id: "base", label: "Базовый" },
  { id: "cubic", label: "Кубический" },
];
const root = document.documentElement;
// «Хотбар» и «Блоки» объединены в «Кубический»: сохранённый старый выбор остаётся кубическим.
export const normalizeDesign = (value) =>
  value === "hotbar" || value === "blocks" ? "cubic" : DESIGNS.some((d) => d.id === value) ? value : "base";
export const currentDesign = () => root.dataset.design || "base";

// Порядок важен: побеждает первое совпадение («разбанить» раньше «бан»).
const RULES = [
  ["stone", /назад|верн|отмен|закры|предыдущ|следующ|вперёд|более |выше|ниже|позже/],
  ["piston", /кик|выгнать/],
  ["tnt", /удал|убрат|очист|снять доступ|завершить все|завершить друг/],
  ["lectern", /слово в фильтр/],
  ["emerald", /разбан|размут|одобр|сохран|подтверд|примен|принят|добав|созда|готов|прикреп|чистый|оставить|завершить/],
  ["anvil", /(^|[^а-яё])(за)?бан(ить)?([^а-яё]|$)/],
  ["sculk", /мут(ить)?([^а-яё]|$)/],
  ["nether", /наказ|^чит$|исключ|волну/],
  ["sign", /подроб|свед|инфо/],
  ["chest", /досье|профил|игрок/],
  ["lectern", /истор|журнал|переписк|архив/],
  ["craft", /настро|измен|редакт|роль|парол|связ|сброс|свойств|фильтр|код/],
  ["prismarine", /провер|показ|наблюд|альт|выполн|отправ|телепорт|загруз/],
  ["planks", /откры|задач|флаг|апелл|в работу|оформ|ввест/],
];
// Блоки, у которых по нажатию проигрывается своя сценка (minecraft-fx.css).
const EFFECTS = new Set(["anvil", "sculk", "piston", "lectern", "books", "chest"]);
const SKIP = ".ui-tab,.ui-chip,.ui-icon-button,.ui-select-trigger,.nav-item,#love-preview-banner *,#love-preview-tools *";
const BUTTONS =
  "button:is(.primary,.secondary,.danger,.success,.quick-action-btn),a:is(.primary,.secondary),.modal-footer>button";
export function blockFor(text, { danger = false, primary = false } = {}) {
  const value = text.trim().toLowerCase();
  const hit = RULES.find(([, pattern]) => pattern.test(value));
  return hit ? hit[0] : danger ? "tnt" : primary ? "redstone" : "stone";
}
const SECTION_ITEMS = {
  dashboard: "compass",
  database: "chest",
  journal: "clock",
  reports: "info",
  appeals: "dos",
  support: "info",
  server: "grass",
  staff: "shield",
  settings: "torch",
  anticheat: "sword",
  "penalty-history": "ban",
  "case-archive": "chest",
  punishments: "ban",
  "chat-filter": "hopper",
  "game-auth": "shield",
  auth: "shield",
  content: "dos",
  notifications: "info",
};

function paint() {
  if (!root.dataset.design) return;
  for (const button of document.querySelectorAll(BUTTONS)) {
    const kind = button.matches(SKIP)
      ? ""
      : button.dataset.mc ||
        blockFor(button.textContent, { danger: button.matches(".danger"), primary: button.matches(".primary") });
    if (!kind) button.removeAttribute("data-block");
    else if (button.dataset.block !== kind) button.dataset.block = kind;
    // Кнопку без подписи нельзя оставить без иконки: «Блоки» прячут её только у подписанных.
    button.toggleAttribute("data-mc-text", !!kind && !!button.textContent.trim());
    // Действия в строках списков: только блок, подпись всплывает при наведении (текст остаётся для чтения с экрана).
    const label = button.textContent.trim();
    const compact = !!kind && !!label && !!button.closest(".row-actions");
    button.toggleAttribute("data-mc-icon", compact);
    if (compact) {
      if (!button.dataset.tooltip) button.dataset.tooltip = label;
      if (!button.title && !button.hasAttribute("aria-label")) button.setAttribute("aria-label", label);
    }
  }
  const section = new URLSearchParams(location.hash.slice(1)).get("section") || "dashboard";
  const title = document.querySelector("#content-area h2");
  const item = SECTION_ITEMS[section] || "compass";
  if (title && title.dataset.item !== item) {
    title.dataset.item = item;
    title.style.setProperty("--it", `var(--it-${item})`);
  }
  for (const element of document.querySelectorAll(":is(#content-area,.modal-overlay) :is(td,div,p)")) {
    const loading = !element.childElementCount && /^Загрузка/.test(element.textContent.trim());
    if (loading !== element.classList.contains("mc-load")) element.classList.toggle("mc-load", loading);
  }
}
let observer = null;
/** Включает дизайн сразу, без перезагрузки. Сохранение выбора остаётся за вызывающим. */
export function applyDesign(value) {
  const design = normalizeDesign(value);
  if (design === "base") {
    delete root.dataset.design;
    observer?.disconnect();
    observer = null;
    return design;
  }
  root.dataset.design = design;
  if (!observer) {
    // Колбэк выполняется до отрисовки кадра, поэтому кнопка не мелькает в обычном виде.
    observer = new MutationObserver((records) => {
      // Консоль дописывает строки постоянно, кнопок в них нет.
      // Кроме первой замены «Загрузка…»: иначе под журналом остаётся полоска опыта.
      const settled = (element) => !element?.closest(".terminal-window") || element.classList.contains("mc-load");
      if (records.some(({ target }) => settled(target.nodeType === 1 ? target : target.parentElement)))
        paint();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  paint();
  return design;
}
// Выбранный слот: рамка остаётся на последней нажатой кнопке (на телефоне наведения нет).
document.addEventListener(
  "click",
  (event) => {
    const hit = root.dataset.design && event.target.closest?.("[data-block]");
    if (!hit) return;
    document.querySelector(".mc-sel")?.classList.remove("mc-sel");
    hit.classList.add("mc-sel");
    playEffect(hit);
  },
  true,
);

// Сценка нажатия: слой точно по размеру кнопки плюс движение самой кнопки (.mc-acting), видно и на телефоне без наведения.
// Окно от этого же нажатия ждёт конца сценки (data-fx-until читает modal-stack.js), иначе она рисуется поверх окна.
const EFFECT_MS = 700;
function playEffect(button) {
  const kind = button.dataset.block;
  if (!EFFECTS.has(kind) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = button.getBoundingClientRect();
  if (!box.width) return;
  const scene = document.createElement("div");
  scene.className = "mc-fx";
  scene.dataset.fx = kind;
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = "<i></i><b></b><u></u>";
  Object.assign(scene.style, {
    left: box.left + "px",
    top: box.top + "px",
    width: box.width + "px",
    height: box.height + "px",
  });
  document.body.append(scene);
  root.dataset.fxUntil = performance.now() + EFFECT_MS;
  button.classList.add("mc-acting");
  setTimeout(() => {
    scene.remove();
    button.classList.remove("mc-acting");
  }, EFFECT_MS);
}

// ---------- Полоса опыта под шапкой при смене раздела ----------
let bar = null;
let timer = 0;
let hiding = 0;
let running = 0;
const fill = (percent) => {
  bar.percent = percent;
  bar.style.setProperty("--p", percent + "%");
};
export function startExperienceBar() {
  const top = document.querySelector(".topbar");
  if (!root.dataset.design || !top) return () => {};
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "mc-xp";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = "<i></i>";
  }
  if (bar.parentNode !== top) top.append(bar);
  running++;
  clearTimeout(hiding);
  clearInterval(timer);
  fill(8);
  bar.classList.add("on");
  timer = setInterval(() => fill(bar.percent + (92 - bar.percent) * 0.35), 160);
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    if (--running) return;
    // Быстрый раздел тоже показывает короткий ход полосы, а не вспышку.
    hiding = setTimeout(() => {
      clearInterval(timer);
      fill(100);
      hiding = setTimeout(() => {
        bar.classList.remove("on");
        fill(0);
      }, 420);
    }, 350);
  };
}
