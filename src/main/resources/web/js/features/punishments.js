import { api, esc, fmtTime, hasPerm, openModal, renderSvgIcon } from "./ui.js";
import { state } from "../state.js";
import { createFilterDrawer } from "../core/filterbar.js";
import { confirmDialog } from "../core/dialogs.js";
import {
  openRestrictionForm,
  openPendingBanForm,
} from "./restriction-forms.js";
const names = { ban: "Баны", mute: "Муты" };
const singular = { ban: "Бан", mute: "Мут" };
const stages = {
  active: "Действующие",
  pending: "На оформлении",
  history: "История",
};
const allowed = (kind) =>
  kind === "ban"
    ? hasPerm("VIEW_BANS") || hasPerm("MANAGE_BANS")
    : hasPerm("MANAGE_MUTES");
export async function renderPunishments(area, historyOnly = false) {
  const kinds = Object.keys(names).filter(allowed);
  if (!kinds.length) {
    area.textContent = "Нет права просмотра наказаний";
    return;
  }
  state.punishmentWorkspace ||= {
    kind: kinds[0],
    stage: historyOnly
      ? "history"
      : hasPerm("VIEW_BANS")
        ? "active"
        : kinds[0] === "ban"
          ? "pending"
          : "active",
    page: 0,
    query: "",
    actor: "",
    from: "",
    to: "",
  };
  const memory = state.punishmentWorkspace;
  if (!kinds.includes(memory.kind)) memory.kind = kinds[0];
  if (historyOnly) memory.stage = "history";
  const lifetime = state.requestGeneration;
  area.innerHTML = `<section class="punishments-workspace reference-penalties"><header class="view-header"><div class="view-title-block"><h2>${historyOnly ? "История наказаний" : "Наказания"}</h2><p>${historyOnly ? "Завершённые баны и муты." : "Выдача и завершение наказаний."}</p></div></header>
    <div class="reference-case-layout punishment-layout"><section class="reference-panel punishment-list-panel"><div class="reference-panel-head"><h3 data-list-title></h3></div>
      <div class="reference-search punishment-toolbar"><div class="ui-filterbar-search"><span class="ui-filterbar-icon">${renderSvgIcon("search", "gray", 14)}</span><input type="search" data-query maxlength="128" value="${esc(memory.query)}" placeholder="Ник или текст причины" aria-label="Игрок или причина"></div><span data-view-filter-anchor hidden></span><button type="button" class="primary toolbar-action" data-create-punishment></button></div>
      <div data-view-filter-fields hidden><div class="form-group" ${kinds.length > 1 ? "" : "hidden"}><label>Тип</label><div class="filter-tags ui-filter-options" role="group" aria-label="Тип наказания">${kinds.map((kind) => `<button type="button" class="filter-tag-btn" data-punishment-kind="${kind}">${names[kind]}</button>`).join("")}</div></div><div class="form-group" ${historyOnly ? "hidden" : ""}><label>Раздел</label><div class="filter-tags ui-filter-options" data-stages role="group" aria-label="Раздел наказаний"></div></div>
        <div data-punishment-filter-fields ${historyOnly ? "" : "hidden"}><div class="form-group"><label>Сотрудник<input type="search" data-actor maxlength="128" value="${esc(memory.actor)}" placeholder="Кто выдал"></label></div><div class="form-group"><label>Период</label><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><input type="date" data-from value="${esc(memory.from)}" aria-label="С даты"><input type="date" data-to value="${esc(memory.to)}" aria-label="По дату"></div></div></div></div>
      <p data-description class="muted"></p><p data-error role="alert" class="form-error"></p><div data-punishment-results class="punishment-records" aria-live="polite"></div><div class="reference-case-pager punishment-pagination" data-pager hidden><button type="button" class="secondary" data-page="-1">Предыдущая</button><span data-count></span><button type="button" class="secondary" data-page="1">Следующая</button></div></section><aside class="reference-panel reference-case-preview punishment-preview" data-punishment-preview aria-label="Карточка наказания" hidden></aside></div></section>`;
  const host = area.firstElementChild,
    results = host.querySelector("[data-punishment-results]"),
    pager = host.querySelector("[data-pager]"),
    preview = host.querySelector("[data-punishment-preview]");
  const alive = () => host.isConnected && state.requestGeneration === lifetime;
  let viewMenu = null;
  let loading = false,
    queued = false,
    timer,
    rows = [],
    total = 0,
    version = 0,
    lastMarkup = null,
    lastPreview = null,
    selectedKey = null;
  function options() {
    if (historyOnly) return ["history"];
    return memory.kind === "ban"
      ? ["active", "pending"].filter((stage) =>
          stage === "pending"
            ? hasPerm("MANAGE_BANS") || hasPerm("VIEW_BANS")
            : hasPerm("VIEW_BANS"),
        )
      : ["active"];
  }
  function header() {
    const availableStages = options();
    if (!availableStages.includes(memory.stage)) memory.stage = availableStages[0];
    for (const button of host.querySelectorAll("[data-punishment-kind]")) {
      button.classList.toggle(
        "active",
        button.dataset.punishmentKind === memory.kind,
      );
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.punishmentKind === memory.kind),
      );
    }
    const stagesEl = host.querySelector("[data-stages]");
    stagesEl.innerHTML = availableStages
      .map(
        (stage) =>
          `<button type="button" class="filter-tag-btn ${stage === memory.stage ? "active" : ""}" data-stage="${stage}">${stages[stage]}</button>`,
      )
      .join("");
    viewMenu ||= createFilterDrawer({
      fields: host.querySelector("[data-view-filter-fields]"),
      anchor: host.querySelector("[data-view-filter-anchor]"),
      title: "Что показать",
      closeOnPick: !historyOnly,
      onReset: historyOnly ? () => {
        for (const selector of ["[data-actor]", "[data-from]", "[data-to]"]) setField(selector, "");
      } : null,
      summary: () => {
        const items = [];
        const pick = (selector) => host.querySelector(selector)?.click();
        if (memory.kind !== kinds[0])
          items.push({ label: names[memory.kind], clear: () => pick(`[data-punishment-kind="${kinds[0]}"]`) });
        const first = options()[0];
        if (memory.stage !== first)
          items.push({ label: stages[memory.stage], clear: () => pick(`[data-stage="${first}"]`) });
        if (historyOnly)
          for (const [selector, label, key] of [["[data-actor]", "Сотрудник", "actor"], ["[data-from]", "С", "from"], ["[data-to]", "По", "to"]])
            if (memory[key]) items.push({ label: `${label}: ${memory[key]}`, clear: () => setField(selector, "") });
        return items;
      },
    });
    viewMenu.refresh();
    host.querySelector("[data-list-title]").textContent = names[memory.kind] + " · " + stages[memory.stage];
    const create = host.querySelector("[data-create-punishment]");
    create.hidden = historyOnly || !hasPerm(memory.kind === "ban" ? "MANAGE_BANS" : "MANAGE_MUTES");
    create.textContent = memory.kind === "ban" ? "Выдать бан" : "Выдать мут";
    const descEl = host.querySelector("[data-description]");
    descEl.textContent =
      memory.stage === "pending"
        ? "Ручной бан ожидает оформления пять минут."
        : "";
    descEl.hidden = !descEl.textContent;
  }
  function query() {
    const p = new URLSearchParams({
      search: memory.query,
      actor: memory.actor,
      offset: String(memory.page * 25),
    });
    if (memory.from)
      p.set(
        "from",
        String(
          Math.floor(new Date(memory.from + "T00:00:00").getTime() / 1000),
        ),
      );
    if (memory.to)
      p.set(
        "to",
        String(Math.floor(new Date(memory.to + "T23:59:59").getTime() / 1000)),
      );
    return p;
  }
  function matches(row) {
    const at = Number(row.at ?? row.createdAt ?? row.created ?? 0);
    return (
      [row.name, row.targetName, row.reason, row.ruleReason].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(memory.query.toLowerCase()),
      ) &&
      String(row.actor || row.creatorName || "")
        .toLowerCase()
        .includes(memory.actor.toLowerCase()) &&
      (!memory.from || at >= Number(query().get("from"))) &&
      (!memory.to || at <= Number(query().get("to")))
    );
  }
  function rowKey(row) {
    return [
      memory.kind,
      memory.stage,
      row.file || row.id || row.uuid || row.name,
      row.at || row.createdAt || row.created || "",
      row.action || "",
    ].join(":");
  }
  function rowInfo(row) {
    const pending = memory.stage === "pending",
      historic = memory.stage === "history",
      file = memory.stage === "archive";
    const status = file
      ? "Сохранено"
      : pending
        ? "Ожидает оформления"
        : historic
          ? {
              APPLIED: "Выдано",
              REMOVED: "Снято",
              ACTIVE: "Действует",
              UNBANNED: "Снят",
              EXPIRED: "Срок истёк",
              CANCELLED: "Отменён",
              DRAFT: "Черновик",
            }[row.action || row.status] || "Завершено"
          : "Действует";
    const expiry = row.expiresAt ?? row.expires;
    return {
      pending,
      historic,
      file,
      status,
      name: row.file || row.name || row.targetName || "Игрок",
      reason: row.reason || row.ruleReason || "Причина не указана",
      actor: row.actor || row.creatorName || "Система",
      at: fmtTime(row.at || row.createdAt || row.created),
      term:
        expiry == null
          ? "Не указан"
          : expiry < 0
            ? "Бессрочно"
            : "До " + fmtTime(expiry),
    };
  }
  function drawPreview() {
    const index = rows.findIndex((row) => rowKey(row) === selectedKey),
      row = rows[index];
    preview.hidden = !row;
    if (!row) {
      preview.replaceChildren();
      lastPreview = null;
      return;
    }
    const info = rowInfo(row);
    const canManage = hasPerm(
      memory.kind === "ban"
        ? "MANAGE_BANS"
        : memory.kind === "mute"
          ? "MANAGE_MUTES"
          : "FREEZE_PLAYERS",
    );
    const remaining = Math.max(
      0,
      (row.deadline || 0) - Math.floor(Date.now() / 1000),
    );
    const actions =
      info.pending && canManage
        ? `<button type="button" class="primary" data-finalize="${index}">Оформить</button><button type="button" class="secondary" data-remove="${index}">Отменить</button>`
        : !info.historic && !info.file && canManage
          ? `<button type="button" class="secondary" data-remove="${index}">Снять</button>`
          : memory.kind === "ban" && info.historic && !info.file && row.status !== "ACTIVE" && canManage
            ? `<button type="button" class="danger" data-delete="${index}">Удалить запись</button>`
            : "";
    const head = `<div class="reference-preview-player"><div class="sidebar-user-avatar">${esc(info.file ? "АР" : info.name.slice(0, 2).toUpperCase())}</div><div><h3>${esc(info.name)}</h3><p>${info.file ? "Материал архива" : `${singular[memory.kind]}${row.id ? " №" + Number(row.id) : ""}`}</p></div></div>`;
    const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    const html = info.file
      ? `${head}<p class="case-reason">Сохранённый материал завершённого обращения.</p>`
      : `${head}<p class="case-reason">${esc(info.reason)}</p><dl class="case-facts">${fact("Статус", `<span class="badge ${info.pending ? "yellow" : "gray"}">${esc(info.status)}</span>`)}${fact("Сотрудник", esc(info.actor))}${fact("Дата", esc(info.at))}${fact(info.pending ? "На оформление" : "Срок", info.pending ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : esc(info.term))}</dl><div class="reference-preview-actions"><button type="button" class="${actions ? "secondary" : "primary"}" data-detail="${index}">Подробнее</button>${actions}</div>`;
    if (html !== lastPreview) {
      preview.innerHTML = html;
      lastPreview = html;
    }
  }
  function draw() {
    const empty =
      memory.stage === "pending"
        ? "Банов на оформлении нет"
        : memory.stage === "archive"
          ? "Архив материалов пуст"
          : memory.stage === "history"
            ? "Записей по выбранным фильтрам нет"
            : "Действующих ограничений не найдено";
    if (!rows.some((row) => rowKey(row) === selectedKey))
      selectedKey = rows[0] ? rowKey(rows[0]) : null;
    host
      .querySelector(".punishment-layout")
      .classList.toggle("punishment-layout-empty", !rows.length);
    const html = rows.length
      ? rows
          .map((row, index) => {
            const info = rowInfo(row),
              selected = rowKey(row) === selectedKey;
            return `<button type="button" class="reference-list-item ${selected ? "selected" : ""}" data-punishment-row="${index}" data-punishment-key="${esc(rowKey(row))}" data-select-punishment="${index}" aria-pressed="${selected}"><span class="reference-type-dot ${info.historic || info.file ? "closed" : ""}"></span><span class="reference-item-content"><strong>${esc(info.name)}</strong><span class="punishment-record-reason">${esc(info.file ? "Материал архива" : info.reason)}</span><small>${esc(info.status)}${info.file ? "" : " · " + esc(info.actor)}</small></span><span class="reference-item-time">${row.id ? "№" + Number(row.id) : info.file ? "Архив" : names[memory.kind]}</span></button>`;
          })
          .join("")
      : `<div class="reference-empty-state"><h3>${empty}</h3><p>${memory.query || memory.actor || memory.from || memory.to ? "Попробуйте изменить фильтры." : "Новые записи появятся здесь автоматически."}</p></div>`;
    if (lastMarkup !== html) {
      const focusedKey = results.contains(document.activeElement) ? document.activeElement.dataset.punishmentKey : null;
      results.innerHTML = html;
      lastMarkup = html;
      if (focusedKey) [...results.querySelectorAll("[data-punishment-key]")].find(button => button.dataset.punishmentKey === focusedKey)?.focus({preventScroll:true});
    }
    drawPreview();
    pager.hidden = total <= 25;
    pager.querySelector("[data-count]").textContent =
      `${total ? memory.page * 25 + 1 : 0}–${Math.min(total, (memory.page + 1) * 25)} из ${total}`;
    pager.querySelector('[data-page="-1"]').disabled = memory.page === 0;
    pager.querySelector('[data-page="1"]').disabled =
      (memory.page + 1) * 25 >= total;
  }
  async function load() {
    if (!alive()) return;
    const request = ++version;
    if (loading) {
      queued = true;
      return;
    }
    loading = true;
    const signature = JSON.stringify(memory);
    try {
      let next, count;
      const params = query();
      if (memory.kind === "ban" && memory.stage !== "pending") {
        params.set("status", memory.stage === "history" ? "ALL" : "ACTIVE");
        const response = await api("GET", "/api/bans/list?" + params);
        next = response.items;
        count = response.total;
      } else if (memory.stage === "history") {
        params.set("kind", "MUTE");
        const response = await api("GET", "/api/moderation/history?" + params);
        next = response.items;
        count = response.total;
      } else {
        const response = await api("GET", "/api/moderation");
        const list = (
          memory.stage === "pending"
            ? response.pending
            : response.restrictions.filter((row) => row.kind === "MUTE")
        ).filter(matches);
        count = list.length;
        next = list.slice(memory.page * 25, memory.page * 25 + 25);
      }
      if (
        !alive() ||
        signature !== JSON.stringify(memory) ||
        request !== version
      )
        return;
      rows = next || [];
      total = Number(count) || 0;
      if (memory.page && memory.page * 25 >= total) {
        memory.page = Math.max(0, Math.ceil(total / 25) - 1);
        queued = true;
        return;
      }
      host.querySelector("[data-error]").textContent = "";
      draw();
    } catch (error) {
      if (alive())
        host.querySelector("[data-error]").textContent = error.message;
    } finally {
      loading = false;
      if (queued && alive()) {
        queued = false;
        load();
      }
    }
  }
  host.addEventListener("click", async (event) => {
    const b = event.target.closest("button");
    if (!b || b.disabled) return;
    if (b.hasAttribute("data-select-punishment")) {
      const row = rows[Number(b.dataset.selectPunishment)];
      if (row) {
        selectedKey = rowKey(row);
        draw();
      }
      return;
    }
    if (b.dataset.punishmentKind) {
      memory.kind = b.dataset.punishmentKind;
      memory.stage = "active";
      memory.page = 0;
      header();
      load();
    }
    if (b.dataset.stage) {
      memory.stage = b.dataset.stage;
      memory.page = 0;
      header();
      load();
    }
    if (b.dataset.page) {
      memory.page += Number(b.dataset.page);
      load();
    }
    if (b.hasAttribute("data-create-punishment"))
      openRestrictionForm(
        memory.kind,
        memory.kind === "ban" ? "Предварительный бан" : "Выдать мут",
        async () => {
          if (memory.kind === "ban") memory.stage = "pending";
          memory.page = 0;
          header();
          await load();
        },
      );
    if (b.dataset.finalize) {
      const row = rows[Number(b.dataset.finalize)];
      openPendingBanForm(row.id, load);
    }
    if (b.dataset.remove) {
      const row = rows[Number(b.dataset.remove)];
      if (memory.kind === "ban" && memory.stage !== "pending") {
        if (
          !(await confirmDialog(
            "Снять блокировку",
            `${row.targetName} сможет снова войти на сервер. Снять бан №${row.id}?`,
          ))
        )
          return;
        b.disabled = true;
        try {
          await api("POST", `/api/bans/${row.id}/unban`);
          await load();
        } catch (error) {
          if (alive())
            host.querySelector("[data-error]").textContent = error.message;
        } finally {
          if (b.isConnected) b.disabled = false;
        }
        return;
      }
      const action = memory.stage === "pending" ? "cancel-ban" : "unmute";
      openRestrictionForm(action, "Снять ограничение", load, row);
    }
    if (b.dataset.delete) {
      const row = rows[Number(b.dataset.delete)];
      if (!(await confirmDialog("Удалить запись", `Бан №${row.id} (${row.targetName}) исчезнет из истории без возможности вернуть.`, "Удалить"))) return;
      b.disabled = true;
      try {
        await api("DELETE", `/api/bans/${row.id}`);
        await load();
      } catch (error) {
        if (alive()) host.querySelector("[data-error]").textContent = error.message;
      } finally {
        if (b.isConnected) b.disabled = false;
      }
      return;
    }
    if (b.dataset.detail) {
      const row = rows[Number(b.dataset.detail)];
      if (memory.kind === "ban" && memory.stage !== "pending") {
        window.viewBanDetails?.(row.id);
        return;
      }
      openModal(
        `<div class="modal-header"><h3>${esc(row.name || row.targetName)}</h3><button class="close-btn" data-modal-close aria-label="Закрыть">×</button></div><div class="modal-body"><h4>${names[memory.kind]}</h4><p>${esc(row.reason || row.ruleReason)}</p><p>Сотрудник: ${esc(row.actor || row.creatorName || "Система")}</p><p>Создано: ${esc(fmtTime(row.at || row.created || row.createdAt))}</p></div>`,
      );
    }
  });
  const fieldOf = (selector) => host.querySelector(selector) || document.querySelector(selector);
  function setField(selector, value) {
    const input = fieldOf(selector);
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  for (const [key, selector] of Object.entries({
    query: "[data-query]",
    actor: "[data-actor]",
    from: "[data-from]",
    to: "[data-to]",
  }))
    host.querySelector(selector).addEventListener("input", (event) => {
      memory[key] = event.target.value;
      memory.page = 0;
      clearTimeout(timer);
      timer = setTimeout(load, 250);
    });
  header();
  await load();
  clearInterval(state.pollers.punishment_workspace);
  state.pollers.punishment_workspace = setInterval(() => {
    if (
      alive() &&
      !document.hidden &&
      !document.querySelector(".modal-overlay") &&
      !preview.contains(document.activeElement)
    )
      load();
  }, 8000);
}
