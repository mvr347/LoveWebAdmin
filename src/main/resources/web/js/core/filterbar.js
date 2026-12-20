// Панель фильтров: строка поиска + кнопка «Фильтры» с выезжающей справа панелью.
// Существующие поля фильтров (чипы, select, даты) переносятся в панель как есть —
// их идентификаторы и обработчики продолжают работать, а в строке остаются
// только поиск, счётчик и чипы активных условий.
//
// Панель — нативный <dialog>: фокус, Esc, inert-страница и возврат фокуса даёт браузер.
let counter = 0;

export function createFilterDrawer({
  fields,
  anchor,
  chipsHost,
  title = "Фильтры",
  summary = () => [],
  onReset = null,
}) {
  const id = `filter-drawer-${++counter}`;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "ui-icon-button ui-filter-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-label", title);
  trigger.dataset.tooltip = title;
  trigger.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg><span class="ui-filter-count" hidden>0</span>`;
  anchor.after(trigger);

  // Поля остаются в странице (скрытыми), пока панель закрыта: так закрытая панель
  // не засоряет DOM вторым <dialog> и поля остаются доступными для скриптов.
  const home = document.createComment("filter-fields-home");
  fields.before(home);
  fields.hidden = true;
  let dialog = null;
  const count = trigger.querySelector(".ui-filter-count");
  const refresh = () => {
    const items = summary();
    count.textContent = String(items.length);
    count.hidden = items.length === 0;
    trigger.classList.toggle("has-filters", items.length > 0);
    if (chipsHost) {
      chipsHost.replaceChildren(
        ...items.map((item) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "ui-filter-chip";
          chip.textContent = item.label;
          chip.setAttribute("aria-label", `Убрать фильтр: ${item.label}`);
          chip.addEventListener("click", () => {
            item.clear();
            refresh();
          });
          return chip;
        }),
      );
      chipsHost.hidden = items.length === 0;
    }
  };
  const buildDialog = () => {
    const el = document.createElement("dialog");
    el.className = "ui-drawer";
    el.id = id;
    el.setAttribute("aria-labelledby", `${id}-title`);
    el.setAttribute("closedby", "any");
    el.innerHTML = `
      <form method="dialog" class="ui-drawer-form">
        <header class="ui-drawer-header">
          <h2 id="${id}-title">${title}</h2>
          <button type="submit" class="close-btn ui-icon-button" aria-label="Закрыть панель фильтров">×</button>
        </header>
        <div class="ui-drawer-body"></div>
        <footer class="ui-drawer-footer">
          ${onReset ? '<button type="button" class="secondary" data-filter-reset>Сбросить</button>' : "<span></span>"}
          <button type="submit" class="primary" autofocus>Готово</button>
        </footer>
      </form>`;
    // Закрытие кликом по затемнению — запасной вариант для браузеров без closedby="any".
    el.addEventListener("click", (event) => {
      if (event.target.closest("[data-filter-reset]")) {
        onReset?.();
        requestAnimationFrame(refresh);
        return;
      }
      if (event.target === el) {
        const box = el.getBoundingClientRect();
        const inside =
          event.clientX >= box.left && event.clientX <= box.right &&
          event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) el.close();
      } else requestAnimationFrame(refresh);
    });
    el.addEventListener("input", refresh);
    el.addEventListener("change", refresh);
    el.addEventListener("close", () => {
      home.after(fields);
      fields.hidden = true;
      el.remove();
      if (dialog === el) dialog = null;
      refresh();
      trigger.focus();
    });
    return el;
  };
  const open = () => {
    if (dialog) return;
    dialog = buildDialog();
    document.body.append(dialog);
    fields.hidden = false;
    dialog.querySelector(".ui-drawer-body").append(fields);
    dialog.showModal();
  };
  trigger.addEventListener("click", open);
  refresh();
  return {
    refresh,
    open,
    close: () => dialog?.close(),
    dispose: () => {
      dialog?.close();
      trigger.remove();
    },
    trigger,
  };
}
