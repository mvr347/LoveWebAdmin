// Каркас загрузки: появляется мгновенно при смене раздела и заменяется реальным содержимым.
// Единственный хук — aria-busy на контейнере; стили лежат в ui-kit.css.
const KINDS = {
  page: () => `
    <div class="sk sk-title"></div><div class="sk sk-sub"></div>
    <div class="sk-tabs">${'<div class="sk sk-tab"></div>'.repeat(4)}</div>
    <div class="sk-grid">${'<div class="sk sk-card"></div>'.repeat(4)}</div>
    <div class="sk sk-chart"></div>`,
  table: () => `
    <div class="sk sk-title"></div><div class="sk sk-sub"></div>
    ${'<div class="sk sk-row"></div>'.repeat(8)}`,
  cards: () => `
    <div class="sk sk-title"></div><div class="sk sk-sub"></div>
    <div class="sk-grid">${'<div class="sk sk-card"></div>'.repeat(6)}</div>`,
};
let lastMessage = "";

export function skeletonMarkup(kind = "page") {
  return `<div class="ui-skeleton" aria-busy="true" inert aria-hidden="true">${(KINDS[kind] || KINDS.page)()}</div>`;
}

/** Объявляет загрузку один раз; повторное одинаковое сообщение отличается неразрывным пробелом (VoiceOver). */
export function announceLoading(message = "Загрузка раздела…") {
  const status = document.getElementById("content-loading-status");
  if (!status) return;
  let text = message;
  if (text === lastMessage) text += "\u00A0";
  lastMessage = text;
  setTimeout(() => {
    status.textContent = text;
  }, 100);
}

export function clearLoadingAnnouncement() {
  const status = document.getElementById("content-loading-status");
  if (status) status.textContent = "";
}

export function showSkeleton(area, kind = "page") {
  area.setAttribute("aria-busy", "true");
  area.innerHTML = skeletonMarkup(kind);
  announceLoading();
}

export function hideSkeleton(area) {
  area.removeAttribute("aria-busy");
  clearLoadingAnnouncement();
}
