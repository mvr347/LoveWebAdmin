import { isPaused, liveToggle } from "../core/live-toggle.js";
import { filterMenuFromButtons } from "../core/filterbar.js";
import { setMarkup } from "../core/transition.js";
import {trustScoreCard} from "../core/trust-score.js";
import { renderGameAccess } from "./server-access.js";
import { renderServerCoreTab } from "./server-core.js";
import { noticeDialog } from "../core/dialogs.js";
import { state } from "../state.js";
import { currentSubsection } from "./subsections.js";
import {
  api,
  confirmAction,
  esc,
  fmtDuration,
  fmtTime,
  hasPerm,
  openModal,
  playerAvatarUrl,
  renderSvgIcon,
  showToast,
} from "./ui.js";
// ==========================================================================
// 5. СЕРВЕР (ИГРОКИ, КОНСОЛЬ, WHITELIST & OPs)
// ==========================================================================

export async function renderServerView() {
  const area = document.getElementById("content-area");
  const sub = currentSubsection("server");
  const subTab = sub?.id;
  area.innerHTML = `
            <div class="view-header">
                <div class="view-title-block">
                    <h2>${esc(sub?.title || "Управление сервером")}</h2>
                    <p>${esc(sub?.intro || "Нет доступных подразделов")}</p>
                </div>
            </div>

            <div id="server-tab-container"></div>
        `;

  // Server auto-refresh
  state.pollers["server_auto_refresh"] = setInterval(() => {
    if (subTab === "players") {
      if(!document.hidden)document.getElementById("server-tab-container")?.refreshPlayers?.();
    }
  }, 8000);
  const mountSubTab = () => {
    const container = document.getElementById("server-tab-container");
    if (!container) return;
    delete container.refreshPlayers;
    clearInterval(state.pollers.console_logs_poller);
    delete state.pollers.console_logs_poller;
    if (subTab === "players") return renderServerPlayersTab(container);
    if (subTab === "console") return renderServerConsoleTab(container);
    if (subTab === "whitelist") return renderServerWhitelistTab(container);
    if (subTab === "core") return renderServerCoreTab(container);
  };
  await mountSubTab();
}
export async function renderServerPlayersTab(container) {
  container.innerHTML = `
            <section class="reference-panel server-players-panel">
                <div class="reference-panel-head">
                    <h3>Игроки сервера</h3>
                </div>
                <div class="reference-search server-players-toolbar">
                    <div class="ui-filterbar-search"><span class="ui-filterbar-icon">${renderSvgIcon("search", "gray", 14)}</span><input type="search" id="srv-player-search" placeholder="Поиск игрока по нику..." aria-label="Поиск игрока по нику"></div>
                    <div class="filter-tags" id="srv-player-status-filter" role="group" aria-label="Статус игроков">
                        <button type="button" class="filter-tag-btn active" data-player-status="online">Только онлайн</button>
                        <button type="button" class="filter-tag-btn" data-player-status="all">Все игроки</button>
                    </div>
                </div>
                <div class="table-wrap server-players-table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Игрок</th>
                                <th>Статус</th>
                                <th>Пинг</th>
                                <th>IP адрес</th>
                                <th>Наиграно</th>
                                <th style="text-align:right;">Действия</th>
                            </tr>
                        </thead>
                        <tbody id="srv-players-tbody">
                            <tr><td colspan="6" style="text-align:center; padding:24px; color:var(--text-dim);">Загрузка игроков...</td></tr>
                        </tbody>
                    </table>
                </div>
            </section>
        `;
  let loadVersion=0;
  let status = "online";
  const statusRow = container.querySelector("#srv-player-status-filter");
  const loadList = async () => {
    const version=++loadVersion;
    const tbody = document.getElementById("srv-players-tbody");
    const q = (
      document.getElementById("srv-player-search")?.value || ""
    ).trim();
    const onlyOnline = status === "online";
    try {
      const stats = await api("GET", "/api/stats");
      const onlineNames = new Set(
        (stats.players || []).map((p) => p.name.toLowerCase()),
      );
      let playerList = [];
      if (onlyOnline) {
        playerList = (stats.players || []).map((p) => ({
          name: p.name,
          uuid: p.uuid,
          isOnline: true,
          ping: p.ping,
          ip: "—",
          playtimeSeconds: 0,
        }));
      } else {
        playerList = await api(
          "GET",
          `/api/players/search?q=${encodeURIComponent(q)}`,
        );
      }
      if(!tbody?.isConnected||version!==loadVersion)return;
      if(onlyOnline&&q)playerList=playerList.filter(player=>player.name.toLowerCase().includes(q.toLowerCase()));
      if (!playerList.length) {
        setMarkup(tbody, `<tr><td colspan="6" style="text-align:center; color:var(--text-dim); padding:24px;">Игроки не найдены</td></tr>`);
        return;
      }
      setMarkup(tbody, playerList
        .map((p) => {
          const isOnline = onlineNames.has(p.name.toLowerCase()) || p.isOnline;
          return `
                        <tr>
                            <td>
                                <div style="display:flex; align-items:center; gap:8px; cursor:pointer;" onclick="window.viewPlayerProfile('${esc(p.name)}')">
                                    <img src="${playerAvatarUrl(p.name)}" class="player-avatar-sm" alt="">
                                    <b>${esc(p.name)}</b>
                                </div>
                            </td>
                            <td>
                                <span class="badge ${isOnline ? "green" : "gray"}">${isOnline ? "● Онлайн" : "Оффлайн"}</span>
                            </td>
                            <td>${isOnline ? `<span class="badge gray">${p.ping || 0} мс</span>` : "—"}</td>
                            <td class="font-mono" style="font-size:12px; color:var(--text-dim);">${esc(p.lastIp || p.ip || "—")}</td>
                            <td style="color:var(--text-muted);">${fmtDuration(p.totalPlaytimeSeconds || p.playtimeSeconds || 0)}</td>
                            <td style="text-align:right;">
                                <div class="row-actions">
                                    <button type="button" class="secondary" onclick="window.viewPlayerProfile('${esc(p.name)}')">Досье</button>
                                    <button type="button" class="secondary row-danger" onclick="window.openQuickBanModal('${esc(p.name)}')">Бан</button>
                                </div>
                            </td>
                        </tr>
                    `;
        })
        .join(""));
    } catch (e) {
      if(tbody?.isConnected&&version===loadVersion)tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--red); padding:20px;">Ошибка загрузки списка</td></tr>`;
    }
  };
  document
    .getElementById("srv-player-search")
    ?.addEventListener("input", loadList);
  statusRow.addEventListener("click", (event) => {
    const button = event.target.closest("[data-player-status]");
    if (!button) return;
    status = button.dataset.playerStatus;
    statusRow
      .querySelectorAll("[data-player-status]")
      .forEach((item) => item.classList.toggle("active", item === button));
    loadList();
  });
  filterMenuFromButtons(statusRow, {
    anchor: container.querySelector(".server-players-toolbar .ui-filterbar-search"),
    title: "Статус игроков",
  });
  container.refreshPlayers=loadList;
  await loadList();
}

// Player Dossier Modal
function dossierBar(percent, color) {
  const width = Math.max(0, Math.min(100, Math.round(percent) || 0));
  return `<div class="dos-xp" aria-hidden="true"><i style="width:${width}%; background:${color};"></i></div>`;
}
export function exposeViewPlayerProfile() {
  window.viewPlayerProfile = async function (playerName) {
    openModal(
      `
            <div class="modal-header">
                <h3>Досье игрока: ${esc(playerName)}</h3>
                <button type="button" class="close-btn" onclick="window.closeCurrentModal()">${renderSvgIcon("close", "gray", 16)}</button>
            </div>
            <div class="modal-body" id="player-dossier-body">
                <div style="text-align:center; padding:30px; color:var(--text-muted);">Загрузка полного досье игрока...</div>
            </div>
        `,
      async () => {
        const body = document.getElementById("player-dossier-body");
        body.closest(".modal")?.classList.add("workspace-drawer");
        try {
          const p = await api(
            "GET",
            `/api/players/${encodeURIComponent(playerName)}`,
          );
          const notes = p.staffNotes || [];
          const bans = p.bans || [];
          if (!body.isConnected) return;
          const score = p.trustScore == null ? NaN : Number(p.trustScore);
          const trustColor = /^#[0-9a-f]{3,8}$/i.test(p.trustColor || "") ? p.trustColor : "var(--green)";
          const tab = (id, icon, label, active) =>
            `<button type="button" class="dos-tab${active ? " active" : ""}" data-tab="${id}" aria-pressed="${!!active}">${renderSvgIcon(icon, "gray", 22)}<span>${label}</span></button>`;
          body.innerHTML = `
                    <div class="dos-hero">
                        <div class="dos-hero-main">
                            <img class="dos-head" src="${esc(playerAvatarUrl(p.name))}" alt="">
                            <div class="dos-who">
                                <h3>${esc(p.name)}</h3>
                                <div class="dos-badges">
                                    <span class="badge ${p.isOnline ? "green" : "gray"}">${p.isOnline ? `● В сети (${esc(String(p.ping))} мс)` : "Оффлайн"}</span>
                                    <span class="badge purple">IP: ${esc(p.ip || "—")}</span>
                                </div>
                                <div class="dos-uuid">${esc(p.uuid)}</div>
                            </div>
                        </div>
                        <div class="dos-trust">
                            ${trustScoreCard(p)}
                            ${Number.isFinite(score) ? dossierBar(score, trustColor) : ""}
                        </div>
                    </div>

                    <div class="dos-tabs" id="dossier-tabs">
                        ${tab("overview", "user", "Обзор", true)}
                        ${tab("behavior", "shield", "Порядочность")}
                        ${tab("actions", "plug", "Быстрые действия")}
                        ${tab("notes", "message", `Заметки стаффа (${notes.length})`)}
                        ${tab("bans", "ban", `Наказания (${bans.length})`)}
                    </div>

                    <div id="dossier-tab-content">
                        <!-- Overview by default -->
                    </div>
                `;
          const dossierContainer = document.getElementById(
            "dossier-tab-content",
          );
          const bigButton = (id, icon, label, hint) =>
            `<button type="button" class="quick-action-btn dos-big" id="${id}"><span class="qa-icon">${renderSvgIcon(icon, "gray", 32)}</span><span class="dos-big-text"><span class="qa-label">${label}</span><span class="qa-sub">${hint}</span></span></button>`;
          const bindAlts = () =>
            document
              .getElementById("act-alts")
              ?.addEventListener("click", () => window.openPlayerAltsModal(p.name));
          const confirmUnmute = (done, fail) =>
            confirmAction(
              "Снятие авто-мута порядочности",
              `Восстановить очки вежливости игрока ${p.name} и выполнить размут?`,
              async () => {
                try {
                  const updated = await api(
                    "POST",
                    `/api/players/${encodeURIComponent(p.name)}/behavior`,
                    { action: "unmute" },
                  );
                  showToast("Авто-мут снят", `${p.name}: вежливость восстановлена`, "success");
                  done(updated);
                } catch (ex) {
                  fail(ex.message || "Не удалось снять авто-мут");
                }
              },
              "Снять авто-мут",
              false,
            );
          const scaleCard = (title, level, levelName, points, max, color) => `
                  <div class="behavior-scale-card">
                    <div class="behavior-scale-head">
                      <span class="stat-label" style="margin:0;">${title}</span>
                      <span class="dos-muted">${esc(levelName || "")}</span>
                    </div>
                    <div class="dos-level" style="color:${color}">Ур. ${Number(level ?? 0)}</div>
                    ${dossierBar((points / max) * 100, color)}
                    <div class="behavior-scale-points">${points} <small>/ ${max} очков</small></div>
                  </div>`;
          const scaleCards = (b) => {
            const max = Math.max(1, Number(b.maxPoints || 7000));
            const polite = Number(b.politenessPoints || 0);
            return `<div class="behavior-cards-grid">
                  ${scaleCard("Вежливость", b.politenessLevel, b.politenessLevelName, polite, max, polite < 2000 ? "var(--red)" : "var(--dos-purple)")}
                  ${scaleCard("Стиль игры", b.playstyleLevel, b.playstyleLevelName, Number(b.playstylePoints || 0), max, "var(--green)")}
                </div>`;
          };
          const renderOverview = () => {
            const stat = (kind, icon, label, value) =>
              `<div class="dos-stat" data-stat="${kind}"><span class="dos-slot">${renderSvgIcon(icon, "gray", 24)}</span><div><div class="stat-label">${label}</div><div class="dos-value">${value}</div></div></div>`;
            dossierContainer.innerHTML = `
                        <div class="dos-stats">
                            ${stat("first", "user", "Первый вход", esc(fmtTime(p.firstJoinedAt)))}
                            ${stat("last", "clock", "Последняя активность", esc(fmtTime(p.lastSeenAt)))}
                            ${stat("played", "zap", "Общее время в игре", esc(fmtDuration(p.playtimeSeconds || 0)))}
                            ${stat("coins", "scales", "Баланс монет (Экономика)", p.economy?.balance != null ? esc(p.economy.balance.toLocaleString()) + " монет" : "Нет актуальных данных")}
                        </div>
                        ${bigButton("act-alts", "search", "Проверить альты", "аккаунты по IP")}
                        ${p.behavior?.available ? scaleCards(p.behavior) : ""}
                    `;
            bindAlts();
          };
          const renderBehavior = async () => {
            dossierContainer.innerHTML = `<div style="text-align:center; padding:24px; color:var(--text-muted);">Загрузка данных о поведении…</div>`;
            let data;
            try {
              data = await api("GET", `/api/players/${encodeURIComponent(p.name)}/behavior`);
            } catch (e) {
              if (dossierContainer.isConnected) {
                dossierContainer.innerHTML = `<div class="error" style="display:block;">${esc(e.message)}</div>`;
              }
              return;
            }
            if (!dossierContainer.isConnected) return;
            const drawBehavior = (payload) => {
              const b = payload.behavior || {};
              p.behavior = b;
              if (!b.available) {
                dossierContainer.innerHTML = `<div class="stat-card"><div class="stat-label">Данные о поведении недоступны</div><p style="margin:6px 0 0; color:var(--text-muted); font-size:13px;">Модуль поведения не установлен или ещё не загрузился на сервере.</p></div>`;
                return;
              }
              const maxPts = Math.max(1, Number(b.maxPoints || 7000));
              const canManageBehavior = hasPerm("MANAGE_BEHAVIOR");
              const history = Array.isArray(payload.history) ? payload.history : [];
              const actionNames = {
                PRAISE: "Похвала",
                COMPLAIN: "Жалоба",
                ADMIN_ADJUSTMENT: "Коррекция",
              };
              dossierContainer.innerHTML = `
                ${scaleCards(b)}
                ${
                  canManageBehavior
                    ? `<form id="behavior-manage-form" class="behavior-manage-card">
                        <div class="behavior-form-top">
                          <fieldset class="radio-pill-group">
                            <legend>Шкала</legend>
                            <label class="radio-pill-option"><input type="radio" name="scale" value="politeness" checked><span>Вежливость</span></label>
                            <label class="radio-pill-option"><input type="radio" name="scale" value="playstyle"><span>Стиль игры</span></label>
                          </fieldset>
                          <fieldset class="radio-pill-group">
                            <legend>Действие</legend>
                            <label class="radio-pill-option"><input type="radio" name="action" value="add" checked><span>Добавить</span></label>
                            <label class="radio-pill-option"><input type="radio" name="action" value="remove"><span>Снять</span></label>
                            <label class="radio-pill-option"><input type="radio" name="action" value="set"><span>Установить</span></label>
                          </fieldset>
                        </div>
                        <div class="behavior-presets-row">
                          <span class="behavior-presets-label">Быстро:</span>
                          <button type="button" class="secondary btn-sm" data-beh-preset="add:100">+100</button>
                          <button type="button" class="secondary btn-sm" data-beh-preset="add:500">+500</button>
                          <button type="button" class="secondary btn-sm" data-beh-preset="remove:100">−100</button>
                          <button type="button" class="secondary btn-sm" data-beh-preset="remove:500">−500</button>
                          <button type="button" class="secondary btn-sm" data-beh-preset="set:3500">Сбросить (3500)</button>
                        </div>
                        <div class="behavior-inputs-row">
                          <label class="behavior-field">
                            <span>Очки</span>
                            <input type="number" id="behavior-amount" name="amount" min="0" max="${maxPts}" value="100" required>
                          </label>
                          <label class="behavior-field">
                            <span>Причина (для аудита)</span>
                            <input type="text" id="behavior-reason" name="reason" maxlength="200" placeholder="Например: ручная коррекция после проверки">
                          </label>
                        </div>
                        <div class="behavior-actions-bar">
                          <button type="submit" class="primary btn-sm" id="behavior-apply-btn">Применить</button>
                          <button type="button" class="secondary btn-sm" id="behavior-unmute-btn">Снять авто-мут</button>
                        </div>
                        <p id="behavior-form-err" role="alert" class="form-error" style="margin:8px 0 0;"></p>
                      </form>`
                    : ""
                }
                <div class="dos-history">
                  <div class="dos-caption">История репутации (${history.length})</div>
                  <div class="dos-history-list">
                    ${
                      history.length
                        ? history
                            .map(
                              (h) => `<div class="dos-event">
                                <span class="dos-slot">${renderSvgIcon(h.action === "PRAISE" ? "plus" : h.action === "COMPLAIN" ? "alert" : "message", "gray", 20)}</span>
                                <div>
                                  <span class="badge ${h.action === "PRAISE" ? "green" : h.action === "COMPLAIN" ? "red" : "purple"}">${esc(actionNames[h.action] || h.action)}</span>
                                  <span class="dos-muted">${esc(h.giverName || "Система")}</span>
                                  <div>${esc(h.details || "—")}</div>
                                  <div class="dos-muted">${esc(fmtTime(h.timestamp))}</div>
                                </div>
                              </div>`,
                            )
                            .join("")
                        : '<div class="dos-empty">Записей истории пока нет</div>'
                    }
                  </div>
                </div>`;
              const form = document.getElementById("behavior-manage-form");
              const errEl = document.getElementById("behavior-form-err");
              form?.querySelectorAll("[data-beh-preset]").forEach((btn) => {
                btn.addEventListener("click", () => {
                  const [act, val] = btn.dataset.behPreset.split(":");
                  const radio = form.querySelector(`input[name="action"][value="${act}"]`);
                  if (radio) radio.checked = true;
                  const amtEl = form.querySelector("#behavior-amount");
                  if (amtEl) amtEl.value = val;
                });
              });
              form?.addEventListener("submit", async (e) => {
                e.preventDefault();
                if (errEl) errEl.textContent = "";
                const scale = form.elements.scale?.value || "politeness";
                const action = form.elements.action?.value || "add";
                const amount = Number(form.elements.amount?.value);
                const reason = (form.elements.reason?.value || "").trim();
                try {
                  const updated = await api(
                    "POST",
                    `/api/players/${encodeURIComponent(p.name)}/behavior`,
                    { scale, action, amount, reason },
                  );
                  showToast("Порядочность обновлена", `${p.name}: изменения применены`, "success");
                  drawBehavior(updated);
                } catch (ex) {
                  if (errEl) errEl.textContent = ex.message || "Не удалось обновить порядочность";
                }
              });
              document.getElementById("behavior-unmute-btn")?.addEventListener("click", () =>
                confirmUnmute(drawBehavior, (message) => {
                  if (errEl) errEl.textContent = message;
                }),
              );
            };
            drawBehavior(data);
          };
          const renderActions = () => {
            const canUnmute = hasPerm("MANAGE_BEHAVIOR") && p.behavior?.available;
            dossierContainer.innerHTML = `
                        <div class="dos-actions">
                            ${
                              p.isOnline
                                ? bigButton("act-kick", "userMinus", "Кикнуть игрока", "спросит причину")
                                : '<div class="dos-empty">Игрок не в сети. Интерактивные действия доступны только когда игрок онлайн на сервере.</div>'
                            }
                            ${bigButton("act-alts", "search", "Проверить альты", "аккаунты по IP")}
                            ${canUnmute ? bigButton("act-unmute", "bell", "Снять авто-мут", "восстановить вежливость") : ""}
                        </div>
                    `;
            bindAlts();
            document.getElementById("act-unmute")?.addEventListener("click", () =>
              confirmUnmute(
                (updated) => {
                  p.behavior = updated.behavior || p.behavior;
                },
                (message) => showToast("Ошибка действия", message, "danger"),
              ),
            );
            const execPlayerAction = async (action, bodyObj = {}) => {
              try {
                const res = await api(
                  "POST",
                  `/api/players/${encodeURIComponent(p.name)}/action`,
                  {
                    action,
                    ...bodyObj,
                  },
                );
                showToast(
                  "Действие выполнено",
                  res.message || "Успешно",
                  "success",
                );
              } catch (e) {
                if (e.message && e.message.includes("не в сети")) {
                  showToast(
                    "Игрок оффлайн",
                    `Игрок ${p.name} не в сети или вышел с сервера`,
                    "warning",
                  );
                } else {
                  showToast(
                    "Ошибка действия",
                    e.message || "Не удалось выполнить действие",
                    "danger",
                  );
                }
              }
            };
            document
              .getElementById("act-kick")
              ?.addEventListener("click", () => {
                const reason = prompt(
                  `Причина кика игрока ${p.name}:`,
                  "Кикнут администратором через веб-панель",
                );
                if (reason !== null && reason.trim())
                  execPlayerAction("kick", {
                    reason: reason.trim(),
                  });
              });
          };
          const renderNotes = () => {
            dossierContainer.innerHTML = `
                        <div id="notes-list-box">
                            ${
                              notes.length
                                ? notes
                                    .map(
                                      (n) => `
                                <div class="dos-book">
                                    <div class="dos-paper">
                                        <div class="dos-paper-meta">Автор: <b>${esc(n.author)}</b> • ${esc(fmtTime(n.createdAt))}</div>
                                        <p>${esc(n.note)}</p>
                                        <button type="button" class="danger btn-sm" data-note-delete="${esc(String(n.id))}">${renderSvgIcon("trash", "white", 14)} Удалить</button>
                                    </div>
                                </div>`,
                                    )
                                    .join("")
                                : '<div class="dos-empty">Заметок пока нет</div>'
                            }
                        </div>
                        <div class="dos-note-form">
                            <label for="new-note-text">Добавить внутреннюю заметку стаффа:</label>
                            <input type="text" id="new-note-text" placeholder="Заметка о поведении игрока (видна только стаффу)...">
                            <button type="button" class="primary btn-sm" id="btn-add-note">Добавить</button>
                        </div>
                    `;
            dossierContainer.querySelectorAll("[data-note-delete]").forEach((button) =>
              button.addEventListener("click", () =>
                window.deleteStaffNote(p.name, Number(button.dataset.noteDelete)),
              ),
            );
            document
              .getElementById("btn-add-note")
              ?.addEventListener("click", async () => {
                const text = document
                  .getElementById("new-note-text")
                  .value.trim();
                if (!text) return;
                try {
                  await api(
                    "POST",
                    `/api/players/${encodeURIComponent(p.name)}/notes`,
                    {
                      note: text,
                    },
                  );
                  showToast(
                    "Заметка сохранена",
                    "Внутренняя заметка успешно добавлена",
                    "success",
                  );
                  window.viewPlayerProfile(p.name);
                } catch (e) {
                  await noticeDialog(
                    "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
                    "Ошибка добавления заметки: " + e.message,
                  );
                }
              });
          };
          const renderBans = () => {
            dossierContainer.innerHTML = `
                        <div class="dos-timeline">
                            ${
                              bans.length
                                ? bans
                                    .map(
                                      (b) => `
                                <div class="dos-tl ${b.status === "ACTIVE" ? "is-active" : ""}">
                                    <div class="dos-tl-card">
                                        <div class="dos-row">
                                            <span class="badge red">${esc(b.ruleReason)}</span>
                                            <span class="badge ${b.status === "ACTIVE" ? "red" : "green"}">${b.status === "ACTIVE" ? "АКТИВЕН" : "СНЯТ"}</span>
                                        </div>
                                        <p>${esc(b.description || "Без описания")}</p>
                                        <div class="dos-muted">Источник: ${esc(b.sourceDisplay || b.creatorName)} • ${esc(fmtTime(b.createdAt))}</div>
                                    </div>
                                </div>`,
                                    )
                                    .join("")
                                : '<div class="dos-empty">Наказаний нет</div>'
                            }
                            <div class="dos-tl is-join"><div class="dos-tl-card"><b>Первый вход</b><div class="dos-muted">${esc(fmtTime(p.firstJoinedAt))}</div></div></div>
                        </div>
                    `;
          };
          document
            .getElementById("dossier-tabs")
            ?.addEventListener("click", (e) => {
              const btn = e.target.closest(".dos-tab");
              if (!btn) return;
              document
                .querySelectorAll("#dossier-tabs .dos-tab")
                .forEach((b) => {
                  b.classList.toggle("active", b === btn);
                  b.setAttribute("aria-pressed", String(b === btn));
                });
              const tab = btn.dataset.tab;
              if (tab === "overview") renderOverview();
              else if (tab === "behavior") renderBehavior();
              else if (tab === "actions") renderActions();
              else if (tab === "notes") renderNotes();
              else if (tab === "bans") renderBans();
            });
          renderOverview();
        } catch (e) {
          body.innerHTML = `<div style="color:var(--red); padding:20px;">Ошибка загрузки досье игрока: ${esc(e.message)}</div>`;
        }
      },
      "modal-lg",
    );
  };
}
export function exposeDeleteStaffNote() {
  window.deleteStaffNote = async function (playerName, noteId) {
    try {
      await api(
        "DELETE",
        `/api/players/${encodeURIComponent(playerName)}/notes/${noteId}`,
      );
      showToast("Заметка удалена", "Заметка стаффа успешно удалена", "info");
      window.viewPlayerProfile(playerName);
    } catch (e) {
      await noticeDialog(
        "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
        "Ошибка удаления заметки: " + e.message,
      );
    }
  };

  // Server Console Tab
}
export async function renderServerConsoleTab(container) {
  container.innerHTML = `
            <div class="terminal-window">
                <div class="terminal-header">
                    <span style="font-weight:600; color:#fff; font-size:13px;">Вывод сервера</span>
                    ${hasPerm("VIEW_SERVER_LOGS") ? liveToggle("console") : ""}
                </div>
                <div class="terminal-logs-body" id="console-logs-body">
                    ${hasPerm("VIEW_SERVER_LOGS") ? "Загрузка последних серверных логов…" : "Просмотр журнала недоступен: требуется право просмотра серверных логов. Выполнение команд остаётся доступным."}
                </div>
                <div class="terminal-input-row">
                    <span class="terminal-prompt">&gt;</span>
                    <input type="text" class="terminal-input" id="console-cmd-input" placeholder="Введите команду (например: list, tps, say Привет)..." autocomplete="off">
                    <button type="button" class="primary btn-sm" id="console-send-btn">Выполнить</button>
                </div>
            </div>
        `;
  const logBody = document.getElementById("console-logs-body");
  const cmdInput = document.getElementById("console-cmd-input");
  const cmdHistory = [];
  let historyIdx = -1;
  const refreshConsoleLogs = async () => {
    if (!hasPerm("VIEW_SERVER_LOGS") || !logBody?.isConnected) return;
    try {
      const logs = await api("GET", "/api/logs/server?mode=recent");
      if (!logBody?.isConnected) return;
      const wasBottom =
        logBody.scrollHeight - logBody.scrollTop <= logBody.clientHeight + 40;
      const changed = setMarkup(logBody, logs
        .map((l) => {
          const msg = l.action || l.message || "";
          let cls = "info";
          if (msg.includes("WARN")) cls = "warn";
          if (msg.includes("ERROR") || msg.includes("Exception")) cls = "error";
          return `<div class="terminal-log-line ${cls}">[${fmtTime(l.timestamp)}] ${esc(msg)}</div>`;
        })
        .join(""));
      if (changed && wasBottom) logBody.scrollTop = logBody.scrollHeight;
    } catch (e) {}
  };
  await refreshConsoleLogs();
  if (!logBody.isConnected) return;
  if (hasPerm("VIEW_SERVER_LOGS")) state.pollers["console_logs_poller"] = setInterval(() => { if (!isPaused("console")) refreshConsoleLogs(); }, 3000);
  const sendCmd = async () => {
    const cmd = cmdInput.value.trim();
    if (!cmd) return;
    cmdHistory.push(cmd);
    historyIdx = cmdHistory.length;
    cmdInput.value = "";
    try {
      await api("POST", "/api/command", {
        command: cmd,
      });
      showToast("Команда отправлена", `/${cmd}`, "info");
      setTimeout(refreshConsoleLogs, 500);
    } catch (e) {
      await noticeDialog(
        "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
        "Ошибка выполнения: " + e.message,
      );
    }
  };
  document
    .getElementById("console-send-btn")
    ?.addEventListener("click", sendCmd);
  cmdInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendCmd();
    else if (e.key === "ArrowUp") {
      if (historyIdx > 0) {
        historyIdx--;
        cmdInput.value = cmdHistory[historyIdx] || "";
      }
    } else if (e.key === "ArrowDown") {
      if (historyIdx < cmdHistory.length - 1) {
        historyIdx++;
        cmdInput.value = cmdHistory[historyIdx] || "";
      } else {
        historyIdx = cmdHistory.length;
        cmdInput.value = "";
      }
    }
  });
}

// Server Whitelist & Operators Tab
export async function renderServerWhitelistTab(container) {
  return renderGameAccess(container);
}

// ==========================================================================
// 6. АУТЕНТИФИКАЦИЯ (СЕССИИ, ИСТОРИЯ ВХОДОВ, LOVEAUTH)
// ==========================================================================
