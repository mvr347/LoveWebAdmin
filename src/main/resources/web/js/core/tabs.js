// Единый компонент вкладок и чипов-фильтров.
// Старые контейнеры (.panel-tabs, .sub-tabs-bar, …) получают единый вид и
// доступность без переписывания каждого экрана: класс .active остаётся
// источником правды, aria-selected / aria-pressed синхронизируются с ним.
export const TAB_CONTAINERS =
  ".panel-tabs,.sub-tabs-bar,.workspace-primary-tabs,.segmented-nav-tabs,.restriction-tabs,.reference-penalty-tabs,.ui-tabs";
export const CHIP_CONTAINERS = ".filter-tags";

const isTabLike = (node) =>
  node.matches?.("button,a[role=tab]") && !node.hidden;

export function tabsOf(container) {
  return [...container.children].filter(isTabLike);
}

export function isActive(tab) {
  return (
    tab.classList.contains("active") ||
    tab.getAttribute("aria-selected") === "true" ||
    tab.getAttribute("aria-current") === "page"
  );
}

export function syncTabs(container) {
  const tabs = tabsOf(container);
  if (!tabs.length) return;
  // Класс .active — источник правды: aria-selected выставляем мы сами и он может отстать на кадр,
  // поэтому старая вкладка с aria-selected="true" не должна перебивать новую активную.
  const selected = tabs.find((tab) => tab.classList.contains("active")) || tabs.find(isActive) || null;
  for (const tab of tabs) {
    tab.classList.add("ui-tab");
    tab.setAttribute("role", "tab");
    if (!tab.hasAttribute("type") && tab.tagName === "BUTTON")
      tab.setAttribute("type", "button");
    const on = tab === selected;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on || (!selected && tab === tabs[0]) ? 0 : -1;
  }
}

export function syncChips(container) {
  for (const chip of container.querySelectorAll(":scope > button")) {
    chip.classList.add("ui-chip");
    chip.setAttribute("aria-pressed", String(chip.classList.contains("active")));
  }
}

export function enhanceTabs(root = document) {
  for (const container of root.querySelectorAll(TAB_CONTAINERS)) {
    if (!container.classList.contains("ui-tabs")) container.classList.add("ui-tabs");
    if (!container.hasAttribute("role")) container.setAttribute("role", "tablist");
    syncTabs(container);
  }
  for (const container of root.querySelectorAll(CHIP_CONTAINERS)) {
    if (container.matches(TAB_CONTAINERS)) continue;
    if (!container.hasAttribute("role")) container.setAttribute("role", "group");
    syncChips(container);
  }
}

let installed = false;
export function installTabs() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("keydown", (event) => {
    const tab = event.target?.closest?.(".ui-tabs > .ui-tab");
    if (!tab) return;
    const keys = { ArrowRight: 1, ArrowLeft: -1, Home: "first", End: "last" };
    if (!(event.key in keys)) return;
    const tabs = tabsOf(tab.parentElement);
    const index = tabs.indexOf(tab);
    const target =
      keys[event.key] === "first"
        ? tabs[0]
        : keys[event.key] === "last"
          ? tabs.at(-1)
          : tabs[(index + keys[event.key] + tabs.length) % tabs.length];
    if (!target) return;
    event.preventDefault();
    for (const item of tabs) item.tabIndex = item === target ? 0 : -1;
    target.focus();
    // Выбор по фокусу только для мгновенных вкладок; вкладки с запросом к серверу
    // выбираются по Enter/Space (data-activate="manual").
    if (!tab.parentElement.hasAttribute("data-activate-manual")) target.click();
  });
  document.addEventListener("click", (event) => {
    const tab = event.target?.closest?.(".ui-tabs > .ui-tab");
    if (tab)
      requestAnimationFrame(() => syncTabs(tab.parentElement));
    const chip = event.target?.closest?.(".filter-tags > .ui-chip");
    if (chip)
      requestAnimationFrame(() => syncChips(chip.parentElement));
  });
  let scheduled = false;
  new MutationObserver((records) => {
    const targets = new Set();
    for (const record of records) {
      const node = record.target;
      if (record.type === "attributes") {
        const holder = node.parentElement;
        if (holder?.matches?.(`${TAB_CONTAINERS},${CHIP_CONTAINERS}`))
          targets.add(holder);
      }
    }
    if (!targets.size || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      for (const holder of targets) {
        if (holder.matches(TAB_CONTAINERS)) syncTabs(holder);
        else syncChips(holder);
      }
    });
  }).observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
    subtree: true,
  });
}
