import { api, esc, hasPerm, openModal, closeModal, renderSvgIcon, showToast } from "./ui.js";
import { confirmDialog } from "../core/dialogs.js";
import { filterMenuFromButtons } from "../core/filterbar.js";
import { setMarkup } from "../core/transition.js";
import { setSubsectionCount } from "./subsections.js";
import { parseDuration } from "./restrictions.js";

const STATES = {
  QUEUED: ["В очереди", "yellow"],
  APPLYING: ["Применяется", "purple"],
  APPLIED: ["Применено", "green"],
  REVIEW: ["Требует проверки", "red"],
  REMOVED: ["Исключён", "gray"],
};
const stateOf = (entry) => STATES[entry.state] || [entry.state, "gray"];
const plural = (n, one, few, many) =>
  `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
export function formatTerm(seconds) {
  if (seconds < 0) return "Бессрочно";
  if (seconds >= 86400 && seconds % 86400 === 0) return plural(seconds / 86400, "день", "дня", "дней");
  if (seconds >= 3600 && seconds % 3600 === 0) return plural(seconds / 3600, "час", "часа", "часов");
  return `${Math.floor(seconds / 60)} мин.`;
}

/** Очередь наказаний: список слева, карточка выбранной записи справа, запуск — в шапке страницы. */
export async function renderWave(container, actions) {
  if (container.waveLoading) return;
  container.waveLoading = true;
  let entries;
  try {
    entries = await api("GET", "/api/vesuvio/wave");
  } catch (error) {
    if (container.isConnected) {
      container.innerHTML = `<p class="reference-error" role="alert">${esc(error.message)}</p>`;
      actions.replaceChildren();
      delete container.waveSnapshot;
      delete container.waveMounted;
    }
    return;
  } finally {
    container.waveLoading = false;
  }
  if (!container.isConnected) return;
  const queued = entries.filter((entry) => entry.state === "QUEUED").length;
  setSubsectionCount("anticheat:wave", queued);
  const snapshot = JSON.stringify(entries);
  if (container.waveSnapshot === snapshot) return;
  container.waveSnapshot = snapshot;
  const canManage = hasPerm("MANAGE_VESUVIO") && hasPerm("MANAGE_BANS");
  const view = (container.waveView ||= { query: "", state: "", selected: null });
  const reload = () => renderWave(container, actions);

  if (!container.waveMounted) {
    container.waveMounted = true;
    container.innerHTML = `<div class="reference-case-layout wave-layout"><section class="reference-panel reference-list-panel"><div class="reference-panel-head"><h3>Очередь наказаний</h3><div class="filter-tags">${[["", "Все"], ...Object.entries(STATES).map(([id, [label]]) => [id, label])]
      .map(([id, label]) => `<button type="button" class="filter-tag-btn ${view.state === id ? "active" : ""}" data-wave-state="${id}">${label}</button>`)
      .join("")}</div></div><div class="reference-search"><div class="ui-filterbar-search"><span class="ui-filterbar-icon">${renderSvgIcon("search", "gray", 14)}</span><input type="search" data-wave-search placeholder="Игрок или причина" aria-label="Игрок или причина" maxlength="100"></div><span class="toolbar-action" data-wave-actions></span></div><div id="wave-entries" class="reference-case-list" aria-live="polite"></div></section><aside class="reference-panel reference-case-preview" aria-label="Запись волны" hidden></aside></div>`;
    filterMenuFromButtons(container.querySelector("[data-wave-state]").parentElement, {
      anchor: container.querySelector(".ui-filterbar-search"),
      title: "Состояние записи",
    });
  }
  const slot = container.querySelector("[data-wave-actions]");
  slot.innerHTML = canManage
    ? `<button type="button" class="primary" id="wave-execute" ${queued ? "" : "disabled"} title="${queued ? "Применить наказания в очереди" : "Нет записей для запуска"}">Запустить волну</button>${queued ? '<button type="button" class="danger" id="wave-clear">Очистить волну</button>' : ""}`
    : "";
  const list = container.querySelector("#wave-entries"),
    aside = container.querySelector(".reference-case-preview"),
    layout = container.querySelector(".wave-layout");

  const draw = () => {
    const query = view.query.trim().toLocaleLowerCase("ru");
    const rows = entries.filter(
      (entry) =>
        (!view.state || entry.state === view.state) &&
        [entry.name, entry.reason].some((text) => String(text || "").toLocaleLowerCase("ru").includes(query)),
    );
    if (!rows.some((entry) => entry.event === view.selected)) view.selected = rows[0]?.event ?? null;
    const chosen = rows.find((entry) => entry.event === view.selected);
    const narrowed = query || view.state;
    setMarkup(
      list,
      rows.length
        ? rows
            .map((entry) => {
              const on = entry === chosen;
              return `<button type="button" class="reference-list-item ${on ? "selected" : ""}" data-wave-event="${esc(entry.event)}" aria-pressed="${on}"><span class="reference-type-dot ${entry.state === "QUEUED" || entry.state === "REVIEW" ? "" : "closed"}"></span><span class="reference-item-content"><strong>${esc(entry.name)} · ${esc(entry.reason)}</strong><small>${esc(stateOf(entry)[0])}</small></span><span class="reference-item-time">${esc(formatTerm(entry.duration))}</span></button>`;
            })
            .join("")
        : `<div class="reference-empty reference-empty-state"><h3>${narrowed ? "Ничего не найдено" : "Наказаний в очереди нет"}</h3><p>${narrowed ? "Измените запрос или фильтр." : "Здесь появятся записи, подготовленные автоматическими проверками."}</p></div>`,
    );
    aside.hidden = !chosen;
    layout.classList.toggle("reference-cases-no-preview", !chosen);
    if (!chosen) return;
    const [label, tone] = stateOf(chosen);
    setMarkup(
      aside,
      `<div class="reference-preview-player"><div class="sidebar-user-avatar">${esc(chosen.name.slice(0, 2).toUpperCase())}</div><div><h3>${esc(chosen.name)}</h3><p>Волна наказаний</p></div></div><p class="case-reason">${esc(chosen.reason)}</p><dl class="case-facts"><div><dt>Статус</dt><dd><span class="badge ${tone}">${esc(label)}</span></dd></div><div><dt>Срок</dt><dd>${esc(formatTerm(chosen.duration))}</dd></div></dl>${canManage && chosen.state === "QUEUED" ? '<div class="reference-preview-actions"><button type="button" class="secondary" data-wave-edit>Изменить наказание</button><button type="button" class="secondary" data-wave-remove>Исключить</button></div>' : ""}`,
    );
  };
  draw();

  container.querySelector("[data-wave-search]").oninput = (event) => {
    view.query = event.target.value;
    draw();
  };
  container.onclick = async (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.waveState !== undefined) {
      view.state = button.dataset.waveState;
      for (const item of button.parentElement.children) item.classList.toggle("active", item === button);
      return draw();
    }
    if (button.dataset.waveEvent) {
      view.selected = entries.find((entry) => String(entry.event) === button.dataset.waveEvent)?.event;
      draw();
      return list.querySelector(".selected")?.focus();
    }
    const entry = entries.find((one) => one.event === view.selected);
    if (!entry) return;
    if (button.matches("[data-wave-edit]")) return editWave(entry, reload);
    if (!button.matches("[data-wave-remove]")) return;
    if (!(await confirmDialog("Исключить из волны", `${entry.name} не будет наказан этой записью.`))) return;
    button.disabled = true;
    try {
      await api("POST", "/api/vesuvio/wave", { action: "remove", event: entry.event });
      await reload();
    } catch (error) {
      showToast("Волна", error.message, "error");
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  };
  const clear = slot.querySelector("#wave-clear");
  if (clear)
    clear.onclick = async () => {
      const pending = entries.filter((entry) => entry.state === "QUEUED");
      if (!(await confirmDialog("Очистить волну", `Из очереди будут исключены все записи: ${pending.length}. Наказания не применятся.`, "Очистить"))) return;
      clear.disabled = true;
      // Сервер исключает по одной записи: каждая остаётся в журнале действий отдельно.
      let failed = 0;
      for (const entry of pending) {
        try {
          await api("POST", "/api/vesuvio/wave", { action: "remove", event: entry.event });
        } catch {
          failed++;
        }
      }
      if (failed) showToast("Волна", `Не удалось исключить записей: ${failed}`, "error");
      else showToast("Волна очищена", `Исключено записей: ${pending.length}`, "success");
      await reload();
    };
  const execute = slot.querySelector("#wave-execute");
  if (execute)
    execute.onclick = async () => {
      if (
        !(await confirmDialog(
          "Запустить волну",
          "Наказания для игроков в очереди будут применены автоматически.",
          "Запустить",
        ))
      )
        return;
      execute.disabled = true;
      try {
        await api("POST", "/api/vesuvio/wave", { action: "execute" });
        showToast("Волна", "Передана серверу. Дождитесь статуса «Применено».", "success");
        await reload();
      } catch (error) {
        showToast("Волна", error.message, "error");
        execute.disabled = false;
      }
    };
}
function editWave(entry, refresh) {
  const overlay = openModal(
    `<div class="modal-header"><h3>Наказание: ${esc(entry.name)}</h3><button type="button" class="close-btn" data-modal-close="true">×</button></div><form id="wave-edit-form"><div class="modal-body"><label>Причина<textarea name="reason" maxlength="1000" required>${esc(entry.reason)}</textarea></label><label>Срок<input name="duration" value="${entry.duration < 0 ? "permanent" : `${entry.duration}s`}" required></label><p id="wave-error" role="alert"></p></div><div class="modal-footer"><button type="button" class="secondary" data-modal-close="true">Отмена</button><button type="submit" class="primary">Сохранить</button></div></form>`,
  );
  const form = document.getElementById("wave-edit-form");
  let busy = false;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      await api("POST", "/api/vesuvio/wave", {
        action: "edit",
        event: entry.event,
        reason: data.reason,
        duration: parseDuration(data.duration),
      });
      if (closeModal(overlay)) await refresh();
    } catch (error) {
      form.querySelector("#wave-error").textContent = error.message;
    } finally {
      busy = false;
      button.disabled = false;
    }
  };
}
