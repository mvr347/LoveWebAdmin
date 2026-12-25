import { filterMenuFromButtons } from "../core/filterbar.js";
import { swapContent, setMarkup } from "../core/transition.js";
import {trustScoreCard} from "../core/trust-score.js";
import { renderGameAccess } from "./server-access.js";
import { noticeDialog } from "../core/dialogs.js";
import { state } from "../state.js";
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

export async function renderServerView(initialTab = "players") {
  const area = document.getElementById("content-area");
  const tabs = [
    ["players", "Список игроков", hasPerm("VIEW_PLAYERS")],
    ["console", "Консоль сервера", hasPerm("EXECUTE_COMMANDS")],
    [
      "whitelist",
      "Вход и операторы",
      hasPerm("MANAGE_WHITELIST") || hasPerm("MANAGE_OPERATORS"),
    ],
  ].filter((t) => t[2]);
  let subTab = tabs.some((t) => t[0] === initialTab)
    ? initialTab
    : tabs[0]?.[0];

  area.innerHTML = `
            <div class="view-header">
                <div class="view-title-block">
                    <h2>Управление сервером</h2>
                    <p>Досье игроков, интерактивная консоль и администрирование списков доступа</p>
                </div>
            </div>

            <!-- Sub Tabs -->
            <div class="workspace-primary-tabs" id="server-sub-tabs" role="tablist" aria-label="Разделы сервера">
                ${tabs.map(([id, label]) => `<button type="button" class="filter-tag-btn ${id === subTab ? "active" : ""}" role="tab" aria-selected="${id === subTab}" data-sub="${id}">${label}</button>`).join("")}
            </div>

            <div id="server-tab-container">
                <!-- Dynamic tab view -->
            </div>
        `;
  document.getElementById("server-sub-tabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-tag-btn");
    if (!btn) return;
    document
      .querySelectorAll("#server-sub-tabs .filter-tag-btn")
      .forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    subTab = btn.dataset.sub;
    swapContent(mountSubTab);
  });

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
                                <th>ИГРОК</th>
                                <th>СТАТУС</th>
                                <th>ПИНГ</th>
                                <th>IP АДРЕС</th>
                                <th>НАИГРАНО</th>
                                <th style="text-align:right;">ДЕЙСТВИЯ</th>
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
                                <span class="badge ${isOnline ? "green" : "gray"}">${isOnline ? "● ОНЛАЙН" : "ОФФЛАЙН"}</span>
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
export function exposeViewPlayerProfile() {
  window.viewPlayerProfile = async function (playerName) {
    openModal(
      `
            <div class="modal-header">
                <h3>ДОСЬЕ ИГРОКА: ${esc(playerName)}</h3>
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
          const trustColor = p.trustColor || "#10b981";
          const trustGrade = p.trustGrade || "A";
          const trustScore = p.trustScore != null ? p.trustScore : 85;
          const notes = p.staffNotes || [];
          const bans = p.bans || [];
          if (!body.isConnected) return;
          body.innerHTML = `
                    <!-- Header Info Bar -->
                    <div style="display:flex; align-items:center; justify-content:space-between; background:var(--card-inner-bg); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px; margin-bottom:18px;">
                        <div style="display:flex; align-items:center; gap:14px;">
                            <img src="${playerAvatarUrl(p.name)}" style="width:48px; height:48px; border-radius:6px; background:var(--bg-surface); border:1px solid var(--border-light);" alt="">
                            <div>
                                <h3 style="font-size:18px; margin-bottom:2px; color:var(--text-main);">${esc(p.name)}</h3>
                                <div style="font-size:11.5px; color:var(--text-muted); font-family:'JetBrains Mono';">${esc(p.uuid)}</div>
                                <div style="margin-top:4px;">
                                    <span class="badge ${p.isOnline ? "green" : "gray"}">${p.isOnline ? `● В СЕТИ (${p.ping} мс)` : "ОФФЛАЙН"}</span>
                                    <span class="badge purple">IP: ${esc(p.ip || "—")}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Trust Score Pill -->
                        <div style="text-align:right; background:var(--card-bg); padding:10px 14px; border-radius:8px; border:1px solid var(--border);">
                            ${trustScoreCard(p)}
                        </div>
                    </div>

                    <!-- Dossier Sub-tabs -->
                    <div class="filter-tags" id="dossier-tabs" style="margin-bottom:14px;">
                        <button type="button" class="filter-tag-btn active" data-tab="overview">Обзор</button>
                        <button type="button" class="filter-tag-btn" data-tab="behavior">Порядочность</button>
                        <button type="button" class="filter-tag-btn" data-tab="actions">Быстрые действия</button>
                        <button type="button" class="filter-tag-btn" data-tab="notes">Заметки стаффа (${notes.length})</button>
                        <button type="button" class="filter-tag-btn" data-tab="bans">Наказания (${bans.length})</button>
                    </div>

                    <div id="dossier-tab-content">
                        <!-- Overview by default -->
                    </div>
                `;
          const dossierContainer = document.getElementById(
            "dossier-tab-content",
          );
          const renderOverview = () => {
            dossierContainer.innerHTML = `
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px;">
                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">Первый вход</div>
                                <div class="font-mono" style="font-size:13px; color:var(--text);">${fmtTime(p.firstJoinedAt)}</div>
                            </div>
                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">Последняя активность</div>
                                <div class="font-mono" style="font-size:13px; color:var(--text);">${fmtTime(p.lastSeenAt)}</div>
                            </div>
                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">Общее время в игре</div>
                                <div style="font-size:16px; font-weight:700; color:var(--accent-light);">${fmtDuration(p.playtimeSeconds || 0)}</div>
                            </div>
                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">Баланс монет (Экономика)</div>
                                <div style="font-size:16px; font-weight:700; color:var(--text-main);">${p.economy?.balance != null ? p.economy.balance.toLocaleString() + " монет" : "Нет актуальных данных"}</div>
                            </div>
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; background:var(--card-inner-bg); padding:12px; border-radius:6px; border:1px solid var(--border); margin-bottom:12px;">
                            <span style="font-size:12px; color:var(--text-muted);">Проверка на связанные аккаунты по IP графу:</span>
                            <button type="button" class="secondary btn-sm" onclick="window.openPlayerAltsModal('${esc(p.name)}')">ПРОВЕРИТЬ АЛЬТЫ</button>
                        </div>

                        ${
                          p.behavior?.available
                            ? `<div class="behavior-cards-grid" style="margin-bottom:0;">
                                <div class="behavior-scale-card">
                                  <div class="behavior-scale-head"><span class="stat-label" style="margin:0;">Вежливость</span><span class="badge purple">Ур. ${Number(p.behavior.politenessLevel ?? 0)}</span></div>
                                  <div class="behavior-scale-points">${Number(p.behavior.politenessPoints ?? 0)} <small>/ ${Number(p.behavior.maxPoints ?? 7000)}</small></div>
                                  <div class="stat-bar-track"><div class="stat-bar-fill purple" style="width:${Math.min(100, Math.round(((Number(p.behavior.politenessPoints ?? 0)) / Math.max(1, Number(p.behavior.maxPoints ?? 7000))) * 100))}%;"></div></div>
                                </div>
                                <div class="behavior-scale-card">
                                  <div class="behavior-scale-head"><span class="stat-label" style="margin:0;">Стиль игры</span><span class="badge green">Ур. ${Number(p.behavior.playstyleLevel ?? 0)}</span></div>
                                  <div class="behavior-scale-points">${Number(p.behavior.playstylePoints ?? 0)} <small>/ ${Number(p.behavior.maxPoints ?? 7000)}</small></div>
                                  <div class="stat-bar-track"><div class="stat-bar-fill" style="background:var(--green); width:${Math.min(100, Math.round(((Number(p.behavior.playstylePoints ?? 0)) / Math.max(1, Number(p.behavior.maxPoints ?? 7000))) * 100))}%;"></div></div>
                                </div>
                              </div>`
                            : ""
                        }
                    `;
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
              const pPts = Number(b.politenessPoints || 0);
              const sPts = Number(b.playstylePoints || 0);
              const pPct = Math.min(100, Math.round((pPts / maxPts) * 100));
              const sPct = Math.min(100, Math.round((sPts / maxPts) * 100));
              const canManageBehavior = hasPerm("MANAGE_BEHAVIOR");
              const history = Array.isArray(payload.history) ? payload.history : [];
              const actionNames = {
                PRAISE: "Похвала",
                COMPLAIN: "Жалоба",
                ADMIN_ADJUSTMENT: "Коррекция",
              };
              dossierContainer.innerHTML = `
                <div class="behavior-cards-grid">
                  <div class="behavior-scale-card">
                    <div class="behavior-scale-head">
                      <span class="stat-label" style="margin:0;">Вежливость</span>
                      <span class="badge purple">Ур. ${Number(b.politenessLevel ?? 0)}${b.politenessLevelName ? " · " + esc(b.politenessLevelName) : ""}</span>
                    </div>
                    <div class="behavior-scale-points">${pPts} <small>/ ${maxPts}</small></div>
                    <div class="stat-bar-track"><div class="stat-bar-fill ${pPts < 2000 ? "red" : "purple"}" style="width:${pPct}%;"></div></div>
                  </div>
                  <div class="behavior-scale-card">
                    <div class="behavior-scale-head">
                      <span class="stat-label" style="margin:0;">Стиль игры</span>
                      <span class="badge green">Ур. ${Number(b.playstyleLevel ?? 0)}${b.playstyleLevelName ? " · " + esc(b.playstyleLevelName) : ""}</span>
                    </div>
                    <div class="behavior-scale-points">${sPts} <small>/ ${maxPts}</small></div>
                    <div class="stat-bar-track"><div class="stat-bar-fill" style="background:var(--green); width:${sPct}%;"></div></div>
                  </div>
                </div>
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
                <div>
                  <div style="font-size:12px; font-weight:700; color:var(--text-dim); text-transform:uppercase; margin-bottom:8px;">История репутации (${history.length})</div>
                  <div class="table-wrap" style="max-height:220px; overflow:auto;">
                    <table>
                      <thead><tr><th>Время</th><th>Событие</th><th>От кого</th><th>Детали</th></tr></thead>
                      <tbody>
                        ${
                          history.length
                            ? history
                                .map(
                                  (h) => `<tr>
                                    <td class="font-mono" style="font-size:11.5px; white-space:nowrap;">${fmtTime(h.timestamp)}</td>
                                    <td><span class="badge ${h.action === "PRAISE" ? "green" : h.action === "COMPLAIN" ? "red" : "purple"}">${esc(actionNames[h.action] || h.action)}</span></td>
                                    <td>${esc(h.giverName || "Система")}</td>
                                    <td style="font-size:12px; color:var(--text-muted);">${esc(h.details || "—")}</td>
                                  </tr>`,
                                )
                                .join("")
                            : '<tr><td colspan="4" class="muted" style="text-align:center;">Записей истории пока нет</td></tr>'
                        }
                      </tbody>
                    </table>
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
              document.getElementById("behavior-unmute-btn")?.addEventListener("click", () => {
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
                      drawBehavior(updated);
                    } catch (ex) {
                      if (errEl) errEl.textContent = ex.message || "Не удалось снять авто-мут";
                    }
                  },
                  "Снять авто-мут",
                  false,
                );
              });
            };
            drawBehavior(data);
          };
          const renderActions = () => {
            if (!p.isOnline) {
              dossierContainer.innerHTML = `<div style="text-align:center; padding:24px; color:var(--text-dim);">Игрок не в сети. Интерактивные действия доступны только когда игрок онлайн на сервере.</div>`;
              return;
            }
            dossierContainer.innerHTML = `
                        <div style="display:flex; gap:12px; margin-bottom:16px; flex-wrap:wrap;">
                            <button type="button" class="quick-action-btn" id="act-kick" style="min-width:160px; flex:1; padding:18px;">
                                <span class="qa-icon" style="margin-bottom:6px;">${renderSvgIcon("userMinus", "red", 24)}</span>
                                <span style="font-weight:700;">КИКНУТЬ ИГРОКА</span>
                            </button>
                        </div>
                    `;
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
                        <div style="margin-bottom:14px; background:var(--card-inner-bg); padding:12px; border-radius:6px; border:1px solid var(--border);">
                            <label>Добавить внутреннюю заметку стаффа:</label>
                            <div style="display:flex; gap:8px;">
                                <input type="text" id="new-note-text" placeholder="Заметка о поведении игрока (видна только стаффу)...">
                                <button type="button" class="primary btn-sm" id="btn-add-note">ДОБАВИТЬ</button>
                            </div>
                        </div>

                        <div id="notes-list-box" style="max-height:220px; overflow-y:auto;">
                            ${
                              notes.length
                                ? notes
                                    .map(
                                      (n) => `
                                <div style="background:var(--card-inner-bg); padding:10px 12px; border-radius:6px; border:1px solid var(--border); margin-bottom:8px; display:flex; justify-content:space-between; align-items:flex-start;">
                                    <div>
                                        <div style="font-size:11px; color:var(--text-dim); margin-bottom:3px;">
                                            Автор: <b style="color:var(--accent-light);">${esc(n.author)}</b> • ${fmtTime(n.createdAt)}
                                        </div>
                                        <div style="color:var(--text-main); font-size:13px;">${esc(n.note)}</div>
                                    </div>
                                    <button type="button" class="secondary btn-sm" onclick="window.deleteStaffNote('${esc(p.name)}', ${n.id})" style="color:var(--red); padding:4px 8px; display:inline-flex; align-items:center;">${renderSvgIcon("trash", "red", 13)}</button>
                                </div>
                            `,
                                    )
                                    .join("")
                                : '<div style="color:var(--text-dim); font-size:12px; text-align:center; padding:16px;">Заметок пока нет</div>'
                            }
                        </div>
                    `;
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
                        <div style="max-height:240px; overflow-y:auto;">
                            ${
                              bans.length
                                ? bans
                                    .map(
                                      (b) => `
                                <div style="background:var(--card-inner-bg); padding:10px 12px; border-radius:6px; border:1px solid var(--border); margin-bottom:8px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                        <span class="badge red">${esc(b.ruleReason)}</span>
                                        <span class="badge ${b.status === "ACTIVE" ? "red" : "green"}">${b.status === "ACTIVE" ? "АКТИВЕН" : "СНЯТ"}</span>
                                    </div>
                                    <div style="font-size:12px; color:var(--text-muted);">${esc(b.description || "Без описания")}</div>
                                    <div style="font-size:11px; color:var(--text-dim); margin-top:4px;">Источник: ${esc(b.sourceDisplay || b.creatorName)} • ${fmtTime(b.createdAt)}</div>
                                </div>
                            `,
                                    )
                                    .join("")
                                : '<div style="color:var(--text-dim); font-size:12px; text-align:center; padding:20px;">Наказаний нет</div>'
                            }
                        </div>
                    `;
          };
          document
            .getElementById("dossier-tabs")
            ?.addEventListener("click", (e) => {
              const btn = e.target.closest(".filter-tag-btn");
              if (!btn) return;
              document
                .querySelectorAll("#dossier-tabs .filter-tag-btn")
                .forEach((b) => b.classList.remove("active"));
              btn.classList.add("active");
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
                    <span style="font-family:'Outfit'; font-weight:700; color:var(--text-heading); font-size:13px;">КОНСОЛЬ СЕРВЕРА MINECRAFT</span>
                    <span class="badge green">Доступ к командам сервера</span>
                </div>
                <div class="terminal-logs-body" id="console-logs-body">
                    ${hasPerm("VIEW_SERVER_LOGS") ? "Загрузка последних серверных логов…" : "Просмотр журнала недоступен: требуется право просмотра серверных логов. Выполнение команд остаётся доступным."}
                </div>
                <div class="terminal-input-row">
                    <span class="terminal-prompt">&gt;</span>
                    <input type="text" class="terminal-input" id="console-cmd-input" placeholder="Введите команду (например: list, tps, say Привет)..." autocomplete="off">
                    <button type="button" class="primary btn-sm" id="console-send-btn">ВЫПОЛНИТЬ</button>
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
  if (hasPerm("VIEW_SERVER_LOGS")) state.pollers["console_logs_poller"] = setInterval(refreshConsoleLogs, 3000);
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
