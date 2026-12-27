// Выбор периода как в Cloudflare: кнопка с текущим периодом открывает список готовых периодов
// и абсолютный диапазон «С — По». Нативный popover (закрытие по Esc и клику снаружи), без самописной ловушки фокуса.
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const DEFAULT_PRESETS = [
  { id: "30m", label: "Последние 30 минут", seconds: 1800 },
  { id: "6h", label: "Последние 6 часов", seconds: 6 * 3600 },
  { id: "12h", label: "Последние 12 часов", seconds: 12 * 3600 },
  { id: "24h", label: "Последние 24 часа", seconds: 86400 },
  { id: "3d", label: "Последние 3 дня", seconds: 3 * 86400 },
  { id: "7d", label: "Последние 7 дней", seconds: 7 * 86400 },
  { id: "14d", label: "Последние 2 недели", seconds: 14 * 86400 },
  { id: "30d", label: "Последние 30 дней", seconds: 30 * 86400 },
  { id: "90d", label: "Последние 90 дней", seconds: 90 * 86400 },
];

const pad = (n) => String(n).padStart(2, "0");
export const toLocalInput = (seconds) => {
  const d = new Date(seconds * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Возвращает текущий диапазон в секундах Unix: {from, to}. */
export function resolveRange(value, presets = DEFAULT_PRESETS, now = Math.floor(Date.now() / 1000)) {
  if (value.preset) {
    const preset = presets.find((p) => p.id === value.preset) || presets[0];
    return { from: now - preset.seconds, to: now };
  }
  return { from: value.from, to: value.to };
}

export function createPeriodPicker({ host, presets = DEFAULT_PRESETS, value = { preset: "24h" }, onChange }) {
  let current = { ...value };
  const id = "period-popover-" + Math.random().toString(36).slice(2, 8);
  host.classList.add("ui-period");
  host.innerHTML = `
    <button type="button" class="ui-period-trigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="${id}">
      <svg data-icon="calendar" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
      <span data-period-label></span>
    </button>
    <div id="${id}" class="ui-period-popover" popover="auto" role="dialog" aria-label="Период">
      <ul class="ui-period-list" role="listbox" aria-label="Готовые периоды">${presets
        .map((p) => `<li><button type="button" role="option" data-period-preset="${esc(p.id)}">${esc(p.label)}<span class="ui-period-check" aria-hidden="true">✓</span></button></li>`)
        .join("")}</ul>
      <form class="ui-period-range">
        <h4>Свой диапазон</h4>
        <label>С<input type="datetime-local" name="from" required></label>
        <label>По<input type="datetime-local" name="to" required></label>
        <p class="ui-period-error" role="alert" hidden></p>
        <button type="submit" class="primary btn-sm">Применить</button>
      </form>
    </div>`;
  const trigger = host.querySelector(".ui-period-trigger");
  const popover = host.querySelector(".ui-period-popover");
  const form = host.querySelector("form");
  const error = host.querySelector(".ui-period-error");

  const label = () => {
    if (current.preset) return (presets.find((p) => p.id === current.preset) || presets[0]).label;
    const fmt = (s) => new Date(s * 1000).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    return `${fmt(current.from)} — ${fmt(current.to)}`;
  };
  const paint = () => {
    host.querySelector("[data-period-label]").textContent = label();
    host.querySelectorAll("[data-period-preset]").forEach((button) => {
      const on = current.preset === button.dataset.periodPreset;
      button.setAttribute("aria-selected", String(on));
      button.classList.toggle("active", on);
    });
    const range = resolveRange(current, presets);
    form.elements.from.value = toLocalInput(range.from);
    form.elements.to.value = toLocalInput(range.to);
  };
  const place = () => {
    const rect = trigger.getBoundingClientRect();
    popover.style.top = `${Math.round(rect.bottom + 6)}px`;
    popover.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
    popover.style.left = "auto";
  };
  const set = (next) => {
    current = next;
    paint();
    popover.hidePopover?.();
    onChange?.({ ...current });
  };

  trigger.addEventListener("click", () => {
    if (typeof popover.showPopover !== "function") return;
    place();
    popover.togglePopover();
  });
  popover.addEventListener("toggle", (event) => trigger.setAttribute("aria-expanded", String(event.newState === "open")));
  host.querySelectorAll("[data-period-preset]").forEach((button) =>
    button.addEventListener("click", () => set({ preset: button.dataset.periodPreset })),
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const from = Math.floor(new Date(form.elements.from.value).getTime() / 1000);
    const to = Math.floor(new Date(form.elements.to.value).getTime() / 1000);
    error.hidden = true;
    if (!(from > 0 && to > 0)) return;
    if (to <= from) {
      error.textContent = "Конец периода должен быть позже начала";
      error.hidden = false;
      return;
    }
    if (to - from > 366 * 86400) {
      error.textContent = "Период не может быть длиннее года";
      error.hidden = false;
      return;
    }
    set({ from, to });
  });
  paint();
  return { get: () => ({ ...current }), range: () => resolveRange(current, presets) };
}
