import { isPaused, liveToggle } from "../core/live-toggle.js";
import { api, esc, fmtTime, hasPerm } from "./ui.js";
import { createFilterDrawer } from "../core/filterbar.js";
import { state } from "../state.js";

// Bounded recent events. The full ban history lives in the punishment workspace.
export function mountAnticheatJournal(host) {
  host.innerHTML = `<section class="reference-panel panel-list anticheat-journal"><div class="reference-panel-head"><h3>События</h3>${liveToggle("anticheat-journal")}</div><div class="reference-search"><div class="ui-filterbar-search"><span class="ui-filterbar-icon"><svg data-icon="search" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></span><input type="search" data-event-search placeholder="Игрок или причина" aria-label="Игрок или причина" maxlength="128"></div><div data-event-fields hidden><div class="form-group"><label>Действие<select data-event-action aria-label="Действие"><option value="">Все действия</option></select></label></div></div>${hasPerm("VIEW_BANS") ? '<button class="tool-button" type="button" data-open-history>История банов</button>' : ""}</div><p role="alert" data-journal-error></p><div data-events aria-live="polite"></div><div class="pagination punishment-pagination" data-event-pager hidden><button class="secondary" type="button" data-prev>Предыдущая</button><span data-event-count></span><button class="secondary" type="button" data-next>Следующая</button></div></section>`;
  let entries = [],
    busy = false,
    page = 0,
    markup = "";
  const labels = {
    BAN: "Бан",
    TEMPBAN: "Временный бан",
    PERMABAN: "Бессрочный бан",
    MUTE: "Мут",
    KICK: "Исключение с сервера",
    UNBAN: "Снятие бана",
    REVIEW: "Ручная проверка",
    WARN: "Предупреждение",
  };
  const input = host.querySelector("[data-event-search]"),
    select = host.querySelector("[data-event-action]"),
    results = host.querySelector("[data-events]"),
    pager = host.querySelector("[data-event-pager]");
  const menu = createFilterDrawer({
    fields: host.querySelector("[data-event-fields]"),
    anchor: host.querySelector(".ui-filterbar-search"),
    summary: () =>
      select.value
        ? [{ label: select.selectedOptions[0].textContent.trim(), clear: () => { select.value = ""; select.dispatchEvent(new Event("change", { bubbles: true })); } }]
        : [],
  });
  const actionName = (action) =>
    labels[String(action).toUpperCase()] || "Другое действие";
  const cleanReason = (reason, playerName) => {
    let text = String(reason || "").trim();
    text = text.replace(/<\/?[a-zA-Z0-9_#:-]+>/g, "").trim();
    if (playerName) {
      const escaped = String(playerName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(
        new RegExp(`^(?:kick|ban|tempban|permaban|mute|tempmute|warn|unban|pardon)\\s+${escaped}\\s+`, "i"),
        "",
      );
    } else {
      text = text.replace(
        /^(?:kick|ban|tempban|permaban|mute|tempmute|warn|unban|pardon)\s+\S+\s+/i,
        "",
      );
    }
    return text
      .replace(/<\/?[a-zA-Z0-9_#:-]+>/g, "")
      .replace(/^\[[^\]]{1,40}\]\s*/, "")
      .trim();
  };
  // Источник вместо названия плагина в квадратных скобках: «Античит», «Безопасность», «Администратор».
  const SOURCES = { vesuvio: "Античит", anticheat: "Античит", loveauth: "Безопасность", auth: "Безопасность", admin: "Администратор", staff: "Администратор" };
  const sourceName = (reason) => {
    const tag = String(reason || "").match(/^\s*\[([^\]]{1,40})\]/);
    return tag ? SOURCES[tag[1].trim().toLowerCase()] || "Администратор" : "Античит";
  };
  function draw() {
    const query = input.value.trim().toLowerCase();
    const filtered = entries.filter(
      (row) =>
        (!select.value || row.action === select.value) &&
        [row.name, cleanReason(row.reason, row.name)].some((text) =>
          String(text || "")
            .toLowerCase()
            .includes(query),
        ),
    );
    page = Math.min(page, Math.max(0, Math.ceil(filtered.length / 25) - 1));
    const rows = filtered.slice(page * 25, page * 25 + 25);
    const next = rows.length
      ? `<div class="table-wrap"><table><thead><tr><th>Игрок</th><th>Действие</th><th>Причина</th><th>Время</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${esc(row.name)}</td><td><span class="badge gray">${esc(actionName(row.action))}</span> <span class="muted">· ${esc(sourceName(row.reason))}</span></td><td>${esc(cleanReason(row.reason, row.name))}</td><td>${esc(fmtTime(row.timestamp))}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="reference-empty-state"><h3>${query || select.value ? "Событий по выбранным фильтрам нет" : "Журнал наказаний пуст"}</h3><p>Новые события появляются автоматически.</p></div>`;
    if (next !== markup) {
      markup = next;
      results.innerHTML = next;
    }
    pager.hidden = filtered.length <= 25;
    pager.querySelector("[data-prev]").disabled = page === 0;
    pager.querySelector("[data-next]").disabled =
      (page + 1) * 25 >= filtered.length;
    pager.querySelector("[data-event-count]").textContent =
      `${page + 1} из ${Math.max(1, Math.ceil(filtered.length / 25))}`;
  }
  async function refresh() {
    if (busy || !host.isConnected || document.hidden) return;
    busy = true;
    try {
      const response = await api("GET", "/api/vesuvio/punishments?limit=100");
      if (!host.isConnected) return;
      entries = Array.isArray(response) ? response.slice(0, 100) : [];
      const actions = [
        ...new Set(entries.map((row) => String(row.action || ""))),
      ].sort();
      const signature = JSON.stringify(actions);
      if (select.dataset.actions !== signature) {
        const selected = select.value;
        select.innerHTML =
          '<option value="">Все действия</option>' +
          actions
            .map(
              (action) =>
                `<option value="${esc(action)}">${esc(actionName(action))}</option>`,
            )
            .join("");
        select.value = actions.includes(selected) ? selected : "";
        select.dataset.actions = signature;
      }
      host.querySelector("[data-journal-error]").textContent = "";
      draw();
    } catch (error) {
      if (host.isConnected)
        host.querySelector("[data-journal-error]").textContent = error.message;
    } finally {
      busy = false;
    }
  }
  input.oninput = select.onchange = () => {
    page = 0;
    draw();
  };
  pager.querySelector("[data-prev]").onclick = () => {
    page--;
    draw();
  };
  pager.querySelector("[data-next]").onclick = () => {
    page++;
    draw();
  };
  const history = host.querySelector("[data-open-history]");
  if (history)
    history.onclick = async () => {
      state.punishmentWorkspace = {
        kind: "ban",
        stage: "history",
        page: 0,
        query: "",
        actor: "",
        from: "",
        to: "",
      };
      const { navigateTo } = await import("./navigation.js");
      await navigateTo("penalty-history");
    };
  const first = refresh();
  clearInterval(state.pollers.anticheat_journal);
  const timer = setInterval(() => {
    if (!host.isConnected) {
      clearInterval(timer);
      return;
    }
    if (!isPaused("anticheat-journal")) refresh();
  }, 8000);
  state.pollers.anticheat_journal = timer;
  return first;
}
