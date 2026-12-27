// Единая кнопка фильтрации: значок-воронка справа от поиска, по нажатию — мини-меню.
// Выбранные условия появляются рядом с воронкой (группа растягивается вправо) и убираются там же.
// Меню — нативный <dialog> (Esc и фокус даёт браузер). Он открывается рядом с исходным
// местом полей, а не в body, поэтому делегированные обработчики экранов продолжают работать.
let counter = 0;

const ICON = `<svg data-icon="filter" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;

export function createFilterDrawer({
  fields,
  anchor,
  chipsHost,
  title = "Фильтры",
  summary = () => [],
  onReset = null,
  closeOnPick = false,
}) {
  const id = `filter-menu-${++counter}`;
  const group = document.createElement("div");
  group.className = "ui-filter-group";
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ui-icon-button ui-filter-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", title);
  trigger.dataset.tooltip = title;
  trigger.innerHTML = ICON;
  const chips = chipsHost || document.createElement("div");
  chips.className = "ui-filter-chips";
  group.append(trigger, chips);
  anchor.after(group);

  const home = document.createComment("filter-fields-home");
  fields.before(home);
  fields.hidden = true;
  let dialog = null;
  const refresh = () => {
    const items = summary();
    trigger.classList.toggle("has-filters", items.length > 0);
    chips.replaceChildren(
      ...items.map((item) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "ui-filter-chip";
        chip.textContent = item.label;
        chip.setAttribute("aria-label", `Убрать фильтр: ${item.label}`);
        chip.addEventListener("click", (event) => {
          event.stopPropagation();
          item.clear();
          refresh();
        });
        return chip;
      }),
    );
    chips.hidden = items.length === 0;
  };
  const place = () => {
    const box = trigger.getBoundingClientRect();
    const width = dialog.offsetWidth;
    const left = Math.max(8, Math.min(box.left, window.innerWidth - width - 8));
    const below = window.innerHeight - box.bottom - 14;
    const up = below < Math.min(dialog.scrollHeight, 220) && box.top > below;
    dialog.style.left = `${left}px`;
    dialog.style.top = up ? "auto" : `${box.bottom + 6}px`;
    dialog.style.bottom = up ? `${window.innerHeight - box.top + 6}px` : "auto";
    dialog.style.maxHeight = `${Math.max(120, up ? box.top - 14 : below)}px`;
  };
  const buildDialog = () => {
    const el = document.createElement("dialog");
    el.className = "ui-filter-menu";
    el.id = id;
    el.setAttribute("aria-label", title);
    el.setAttribute("closedby", "any");
    el.innerHTML = `<div class="ui-filter-menu-body"></div>${onReset ? '<footer><button type="button" data-filter-reset>Сбросить всё</button></footer>' : ""}`;
    el.addEventListener("click", (event) => {
      if (event.target.closest("[data-filter-reset]")) {
        onReset();
        el.close();
        return;
      }
      if (event.target === el) {
        const box = el.getBoundingClientRect();
        const inside =
          event.clientX >= box.left && event.clientX <= box.right &&
          event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) el.close();
        return;
      }
      const picked = closeOnPick && event.target.closest(".ui-filter-options > button");
      // Ждём, пока обработчик экрана переключит .active
      setTimeout(() => (picked ? el.close() : refresh()), 0);
    });
    // Esc закрывает только меню, а не окно под ним
    el.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      el.close();
    });
    el.addEventListener("input", refresh);
    el.addEventListener("change", refresh);
    el.addEventListener("close", () => {
      home.after(fields);
      fields.hidden = true;
      el.remove();
      if (dialog === el) dialog = null;
      trigger.setAttribute("aria-expanded", "false");
      refresh();
      trigger.focus();
    });
    return el;
  };
  const open = () => {
    if (dialog?.isConnected) return;
    dialog = buildDialog();
    home.after(dialog);
    fields.hidden = false;
    dialog.querySelector(".ui-filter-menu-body").append(fields);
    trigger.setAttribute("aria-expanded", "true");
    dialog.showModal();
    place();
  };
  trigger.addEventListener("click", open);
  refresh();
  return {
    refresh,
    open,
    close: () => dialog?.close(),
    dispose: () => {
      dialog?.close();
      group.remove();
    },
    trigger,
  };
}

/** Ряд кнопок-переключателей превращается в пункты меню. Первая кнопка — значение по умолчанию. */
export function filterMenuFromButtons(row, { anchor = null, title = "Фильтр" } = {}) {
  const fields = document.createElement("div");
  row.before(fields);
  fields.append(row);
  row.classList.add("filter-tags", "ui-filter-options");
  row.removeAttribute("style");
  if (!anchor) {
    anchor = document.createElement("span");
    anchor.hidden = true;
    fields.before(anchor);
  }
  const options = () => [...row.querySelectorAll(":scope > button")];
  const text = (button) => {
    const copy = button.cloneNode(true);
    copy.querySelectorAll(".badge").forEach((node) => node.remove());
    return copy.textContent.replace(/\(\d+\)/g, "").trim();
  };
  return createFilterDrawer({
    fields,
    anchor,
    title,
    closeOnPick: true,
    summary: () => {
      const active = row.querySelector(":scope > button.active");
      return active && active !== options()[0]
        ? [{ label: text(active), clear: () => options()[0].click() }]
        : [];
    },
  });
}
