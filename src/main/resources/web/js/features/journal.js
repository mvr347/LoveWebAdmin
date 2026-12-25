import { createFilterDrawer, filterMenuFromButtons } from "../core/filterbar.js";
import {plainLogText} from "../core/log-text.js";
import { state } from "../state.js";
import { api, esc, fmtTime, hasPerm, openModal, renderSvgIcon } from "./ui.js";
// ==========================================================================
// 2. ЖУРНАЛ (ПОЛНЫЙ ЛОГ, ФИЛЬТРЫ, ДЕТАЛИ, ЭКСПОРТ)
// ==========================================================================

export async function renderJournalView(mode = "server") {
  const area = document.getElementById("content-area");
  const canViewWebLogs = hasPerm("VIEW_WEB_LOGS");
  const isAdminMode = mode === "admin";
  let primaryMode = mode === "web" && canViewWebLogs ? "web" : "server"; // 'web' or 'server'
  let webSubfilter = "ALL"; // ALL, AUTH, PUNISHMENTS, REPORTS, ROLES
  let serverSubfilter = "ALL"; // ALL, CHAT, COMMANDS (только «Игроки»)
  let filterStaff = "";
  let filterActionType = "ALL";
  let filterDateFrom = "";
  let filterDateTo = "";
  let searchQuery = "";
  let cachedWebLogs = [];
  let cachedServerLogs = [];
  let sortKey = "time";
  let sortDir = "desc"; // 'asc' | 'desc'

  const pageTitle =
    primaryMode === "web"
      ? "Журнал сайта"
      : isAdminMode
        ? "Журнал сервера · Администраторы"
        : "Журнал сервера · Игроки";
  const pageSubtitle =
    primaryMode === "web"
      ? "Действия сотрудников на сайте. Команды и действия в игре пишутся в журнал сервера"
      : isAdminMode
        ? "Команды администраторов и модераторов на сервере"
        : "Чат и команды игроков";

  area.innerHTML = `
            <div class="view-header">
                <div class="view-title-block">
                    <h2>${pageTitle}</h2>
                    <p>${pageSubtitle}</p>
                </div>
            </div>

            <!-- Primary Mode Tabs (Web vs Server) -->
            <div class="segmented-nav-tabs" style="margin-bottom:18px;${isAdminMode ? "display:none;" : ""}">
                ${
                  canViewWebLogs
                    ? `
                <button type="button" class="segmented-nav-tab ${primaryMode === "web" ? "active" : ""}" data-mode="web">
                    ${renderSvgIcon("globe", "violet", 16)}
                    <span>Веб-журнал</span>
                </button>`
                    : ""
                }
                <button type="button" class="segmented-nav-tab ${primaryMode === "server" ? "active" : ""}" data-mode="server">
                    ${renderSvgIcon("server", "gray", 16)}
                    <span>Игровой журнал</span>
                </button>
            </div>

            <!-- Поиск и фильтры: остальные условия лежат в выезжающей панели -->
            <div class="ui-filterbar" id="journal-filterbar">
                <div class="ui-filterbar-search">
                    <span class="ui-filterbar-icon">${renderSvgIcon("search", "gray", 14)}</span>
                    <input type="text" id="journal-search-input" placeholder="Поиск по содержанию лога…" aria-label="Поиск по содержанию лога">
                </div>
            </div>
            <div class="ui-filter-chips" id="journal-filter-chips" hidden></div>
            <div id="journal-filter-fields" hidden>
                <div class="form-group">
                    <label>Категория</label>
                    <div class="filter-tags" id="journal-subfilters"></div>
                </div>
                <div class="form-group">
                    <label for="journal-filter-staff">Сотрудник</label>
                    <input type="text" id="journal-filter-staff" placeholder="Ник сотрудника">
                </div>
                <div class="form-group">
                    <label for="journal-filter-action">Тип действия</label>
                    <select id="journal-filter-action">
                        <option value="ALL">Все типы действий</option>
                        <option value="AUTH">Авторизация / Сессии</option>
                        <option value="PUNISHMENTS">Баны / Наказания</option>
                        <option value="REPORTS">Жалобы игроков</option>
                        <option value="ROLES">Роли и персонал</option>
                        <option value="MAINTENANCE">Технические работы</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="journal-filter-from">Период</label>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <input type="date" id="journal-filter-from" aria-label="С даты">
                        <input type="date" id="journal-filter-to" aria-label="По дату">
                    </div>
                </div>
                <button type="button" class="secondary" id="journal-reset-filters" hidden>Сбросить</button>
            </div>

            <!-- Logs Table Container -->
            <div class="table-wrap">
                <table>
                    <thead id="journal-table-head">
                        <!-- Dynamic headers -->
                    </thead>
                    <tbody id="journal-table-body">
                        <tr><td colspan="5" style="text-align:center; color:var(--text-dim); padding:24px;">Загрузка журнала...</td></tr>
                    </tbody>
                </table>
            </div>
        `;
  const ROUTINE_COMMANDS = new Set([
    "home", "homes", "sethome", "delhome", "spawn", "warp", "warps", "rtp", "wild", "back",
    "tpa", "tpahere", "tpaccept", "tpdeny", "tpcancel", "tpoff", "tpon",
    "msg", "tell", "w", "whisper", "m", "pm", "r", "reply", "me", "ignore", "unignore", "mail",
    "bal", "balance", "money", "pay", "shop", "ah", "auction", "trade", "sell", "buy",
    "clan", "clans", "c", "cc", "claim", "claims", "trust", "untrust",
    "rep", "behavior", "behaviour", "contracts", "contract", "quests", "quest",
    "achievements", "achievement", "marks", "mark", "duel", "duels", "hunt", "bounty", "brew",
    "craft", "ec", "enderchest", "workbench", "wb", "anvil", "hat", "sit", "lay", "crawl",
    "spin", "skin", "afk", "suicide", "help", "rules", "list", "ping", "playtime", "stats",
    "top", "baltop", "login", "register", "reg", "logout", "changepassword", "2fa", "auth",
    "lovenotify", "notify",
    "loveclaims", "lc",
    "lovecontracts",
    "lovebehavior",
    "loveduels",
    "lovehunt",
    "loveclans",
    "loveadaptation",
    "lovebrew",
    "lovechatfilter", "lwa", "loveauth", "lauth",
    "lovemarks", "loveachievements", "lovecore", "loveessential",
  ]);
  const ROUTINE_LE_SUBS = new Set([
    "spawn", "home", "homes", "sethome", "delhome", "warp", "warps",
    "tpa", "tpahere", "tpaccept", "tpdeny", "tpcancel", "back", "rtp",
    "afk", "msg", "reply", "hat", "workbench", "enderchest",
  ]);
  const isRoutineCommandRow = (row) => {
    if (!row || row.type !== "КОМАНДА" || row.raw?.isSuspicious) return false;
    const rawCmd = String(row.action || "").trim().replace(/^\/+/, "");
    if (!rawCmd) return false;
    const parts = rawCmd.split(/\s+/);
    const first = parts[0].toLowerCase();
    const colon = first.indexOf(":");
    const base = colon >= 0 ? first.slice(colon + 1) : first;
    if (base === "le" && parts.length >= 2) {
      return ROUTINE_LE_SUBS.has(parts[1].toLowerCase());
    }
    return ROUTINE_COMMANDS.has(base);
  };
  const syncFilterControlsVisibility = () => {
    const actionSelect = document.getElementById("journal-filter-action");
    const actionHost = actionSelect?.closest(".ui-select") || actionSelect;
    if (actionHost) actionHost.style.display = primaryMode === "web" ? "" : "none";
  };
  const renderSubfilters = () => {
    const container = document.getElementById("journal-subfilters");
    if (!container) return;
    if (primaryMode === "web") {
      container.innerHTML = `
                    <button type="button" class="filter-tag-btn ${webSubfilter === "ALL" ? "active" : ""}" data-sub="ALL">Все веб-действия</button>
                    <button type="button" class="filter-tag-btn ${webSubfilter === "AUTH" ? "active" : ""}" data-sub="AUTH">Входы и выходы</button>
                    <button type="button" class="filter-tag-btn ${webSubfilter === "PUNISHMENTS" ? "active" : ""}" data-sub="PUNISHMENTS">Баны и наказания</button>
                    <button type="button" class="filter-tag-btn ${webSubfilter === "REPORTS" ? "active" : ""}" data-sub="REPORTS">Рассмотренные жалобы</button>
                    <button type="button" class="filter-tag-btn ${webSubfilter === "ROLES" ? "active" : ""}" data-sub="ROLES">Роли и персонал</button>
                `;
    } else {
      container.innerHTML = [["ALL", "Чат и команды"], ["CHAT", "Только чат"], ["COMMANDS", "Только команды"]]
        .map(([id, label]) => `<button type="button" class="filter-tag-btn ${serverSubfilter === id ? "active" : ""}" data-sub="${id}">${label}</button>`)
        .join("");
    }
    syncFilterControlsVisibility();
  };
  const sortIndicator = (key) => {
    if (sortKey !== key) return ' <span style="opacity:.35">↕</span>';
    return sortDir === "asc"
      ? ' <span style="color:var(--accent)">↑</span>'
      : ' <span style="color:var(--accent)">↓</span>';
  };
  const normalizeLogTime = (t) => {
    if (t == null || t === "") return 0;
    if (typeof t === "number") return t > 1e12 ? Math.floor(t / 1000) : t;
    const n = Number(t);
    if (!Number.isNaN(n) && String(t).trim() !== "")
      return n > 1e12 ? Math.floor(n / 1000) : n;
    const d = Date.parse(String(t));
    return Number.isNaN(d) ? 0 : Math.floor(d / 1000);
  };
  const applySort = (list) => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === "time") {
        return (normalizeLogTime(a.time) - normalizeLogTime(b.time)) * dir;
      }
      const va = String(a[sortKey] || "").toLowerCase();
      const vb = String(b[sortKey] || "").toLowerCase();
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return normalizeLogTime(b.time) - normalizeLogTime(a.time);
    });
  };
  const renderTableHead = () => {
    const thead = document.getElementById("journal-table-head");
    if (!thead) return;
    const th = (key, label, style) =>
      `<th data-sort="${key}" style="cursor:pointer;user-select:none;${style || ""}" title="Сортировать по колонке">${label}${sortIndicator(key)}</th>`;
    if (primaryMode === "web") {
      thead.innerHTML = `
                    <tr>
                        ${th("time", "Время", "width:170px;")}
                        ${th("actor", "Сотрудник", "width:170px;")}
                        ${th("type", "Категория", "width:140px;")}
                        ${th("action", "Действие", "")}
                        <th style="width:90px; text-align:right;">Детали</th>
                    </tr>
                `;
    } else {
      thead.innerHTML = `
                    <tr>
                        ${th("time", "Время", "width:170px;")}
                        ${th("actor", "Источник", "width:160px;")}
                        ${th("type", "Тип", "width:130px;")}
                        ${th("action", "Сообщение / Команда", "")}
                        <th style="width:90px; text-align:right;">Детали</th>
                    </tr>
                `;
    }
    thead.querySelectorAll("th[data-sort]").forEach((el) => {
      el.addEventListener("click", () => {
        const key = el.getAttribute("data-sort");
        if (sortKey === key) {
          sortDir = sortDir === "asc" ? "desc" : "asc";
        } else {
          sortKey = key;
          sortDir = key === "time" ? "desc" : "asc";
        }
        renderTableHead();
        renderTableRows();
      });
    });
  };
  const sanitizeWebAction = (actionStr) => {
    if (!actionStr) return "";
    return actionStr
      .replace(/\(IP:\s*[^)]+\)/gi, "")
      .replace(
        /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
        "",
      )
      .replace(/\s{2,}/g, " ")
      .trim();
  };
  const categorizeWebAction = (act) => {
    const s = (act || "").toLowerCase();
    if (
      s.includes("вошёл") ||
      s.includes("вышел") ||
      s.includes("вход") ||
      s.includes("сесси") ||
      s.includes("2fa") ||
      s.includes("парол")
    ) {
      return {
        type: "Авторизация",
        typeClass: "purple",
      };
    }
    if (
      s.includes("бан") ||
      s.includes("разбан") ||
      s.includes("кик") ||
      s.includes("наказан")
    ) {
      return {
        type: "Наказание",
        typeClass: "red",
      };
    }
    if (s.includes("жалоб") || s.includes("репорт")) {
      return {
        type: "Жалобы",
        typeClass: "purple",
      };
    }
    if (
      s.includes("рол") ||
      s.includes("персонал") ||
      s.includes("сотрудник") ||
      s.includes("прав") ||
      s.includes("приглаш") ||
      s.includes("инвайт")
    ) {
      return {
        type: "Персонал",
        typeClass: "yellow",
      };
    }
    if (s.includes("тех") || s.includes("maintenance")) {
      return {
        type: "Тех. работы",
        typeClass: "yellow",
      };
    }
    return {
      type: "Действие",
      typeClass: "gray",
    };
  };
  let loadVersion = 0,
    pendingLogs = null;
  const newEvents = document.createElement("button");
  newEvents.type = "button";
  newEvents.className = "secondary journal-new-events";
  newEvents.hidden = true;
  area.querySelector(".view-header").append(newEvents);
  newEvents.onclick = () => {
    if (!pendingLogs) return;
    cachedWebLogs = pendingLogs.web;
    cachedServerLogs = pendingLogs.server;
    pendingLogs = null;
    newEvents.hidden = true;
    renderTableRows();
  };
  const loadLogs = async (background = false) => {
    const version = ++loadVersion;
    let nextWeb = cachedWebLogs,
      nextServer = cachedServerLogs;
    const body = document.getElementById("journal-table-body");
    try {
      if (primaryMode === "web") {
        let queryUrl = "/api/logs/web?limit=300";
        if (filterStaff)
          queryUrl += `&staff=${encodeURIComponent(filterStaff)}`;
        if (filterActionType && filterActionType !== "ALL")
          queryUrl += `&action=${encodeURIComponent(filterActionType)}`;
        if (filterDateFrom) {
          const fromSec = Math.floor(new Date(filterDateFrom).getTime() / 1000);
          queryUrl += `&from=${fromSec}`;
        }
        if (filterDateTo) {
          const toSec =
            Math.floor(new Date(filterDateTo).getTime() / 1000) + 86399;
          queryUrl += `&to=${toSec}`;
        }
        const rawLogs = await api("GET", queryUrl).catch(() => []);
        nextWeb = rawLogs
          .filter((l) => {
            const act = (l.action || "").toLowerCase();
            if (act.includes("открыл раздел") || act.includes("открыл вкладку"))
              return false;
            return true;
          })
          .map((l) => {
            const cleanAction = sanitizeWebAction(plainLogText(l.action));
            const cat = categorizeWebAction(cleanAction);
            return {
              id: l.id,
              time: normalizeLogTime(l.timestamp),
              actor: l.actor || "Система",
              action: cleanAction,
              type: cat.type,
              typeClass: cat.typeClass,
              raw: {...l,action:plainLogText(l.action)},
            };
          });
        nextWeb = applySort(nextWeb);
      } else {
        const [sLogs, cmdLogs] = await Promise.all([
          isAdminMode ? [] : api("GET", "/api/logs/server?limit=200").catch(() => []),
          api("GET", "/api/staff-audit/logs?limit=100").catch(() => ({
            logs: [],
          })),
        ]);
        const staffNames = new Set(
          (cmdLogs?.admins || [])
            .flatMap((a) => [a.username, a.minecraftName, a.nick])
            .filter(Boolean)
            .map((n) => n.toLowerCase()),
        );
        let list = [];
        (Array.isArray(sLogs) ? sLogs : []).forEach((s) => {
          // API отдаёт { id, actor, action, timestamp }
          const msg = plainLogText(s.message || s.action || "");
          const msgLow = msg.toLowerCase();
          if (
            msgLow.includes("loveauth_limbo") ||
            /(?:issued server command:\s*\/?|^\s*\/)(?:[a-z0-9_-]+:)?(?:login|l|log|register|reg|changepassword|changepass|cp|2fa|totp|loveauth|lauth|auth)\b/i.test(msgLow)
          ) {
            return;
          }
          const chat = msg.match(/^<([^>]{1,32})>\s*(.*)$/s);
          const command = msg.match(/^(\S{1,32}) issued server command:\s*(.*)$/is);
          const who = chat?.[1] || command?.[1] || s.actor || s.logger || "Сервер";
          let type = "ИНФО";
          let typeClass = "gray";
          const lvl = String(s.level || "").toUpperCase();
          if (lvl === "CHAT" || chat) {
            type = "ЧАТ";
            typeClass = "green";
          } else if (command || msg.trim().startsWith("/")) {
            type = "КОМАНДА";
            typeClass = "cyan";
          } else if (
            lvl === "WARN" ||
            lvl === "WARNING" ||
            /\bwarn(ing)?\b/i.test(msg)
          ) {
            type = "WARN";
            typeClass = "yellow";
          } else if (
            lvl === "ERROR" ||
            lvl === "SEVERE" ||
            /\b(error|severe|exception)\b/i.test(msg)
          ) {
            type = "ОШИБКА";
            typeClass = "red";
          } else if (
            msgLow.includes("joined the game") ||
            msgLow.includes("left the game") ||
            msgLow.includes("joined") ||
            msgLow.includes("left the")
          ) {
            type = "СЕРВЕР";
            typeClass = "green";
          }
          if ((type !== "ЧАТ" && type !== "КОМАНДА") || staffNames.has(who.toLowerCase())) return;
          list.push({
            id:
              "srv_" +
              (s.id != null
                ? s.id
                : String(s.timestamp || "") + ":" + String(msg)),
            time: normalizeLogTime(s.timestamp),
            actor: who,
            action: command ? command[2] : chat ? chat[2] : msg,
            type,
            typeClass,
            raw: {...s,message:plainLogText(s.message),action:plainLogText(s.action)},
          });
        });
        const cmdArr = Array.isArray(cmdLogs)
          ? cmdLogs
          : (cmdLogs && cmdLogs.logs) || [];
        (isAdminMode ? cmdArr : []).forEach((c) => {
          const cmd = c.command != null ? String(c.command) : c.action || "";
          list.push({
            id:
              "cmd_" +
              (c.id != null
                ? c.id
                : String(c.timestamp) + ":" + String(c.command)),
            time: normalizeLogTime(c.timestamp),
            actor: c.adminUsername || c.actor || "Персонал",
            action: cmd ? (cmd.startsWith("/") ? cmd : "/" + cmd) : "",
            type: "КОМАНДА",
            typeClass: c.isSuspicious ? "yellow" : "cyan",
            raw: c,
          });
        });
        nextServer = applySort(isAdminMode ? list.filter((row) => !isRoutineCommandRow(row)) : list);
      }
      if (version !== loadVersion || !body?.isConnected) return;
      if (background) {
        const before = JSON.stringify(
            primaryMode === "web" ? cachedWebLogs : cachedServerLogs,
          ),
          after = JSON.stringify(primaryMode === "web" ? nextWeb : nextServer);
        if (before !== after) {
          pendingLogs = { web: nextWeb, server: nextServer };
          newEvents.hidden = false;
          const oldIds = new Set(
            (primaryMode === "web" ? cachedWebLogs : cachedServerLogs).map(
              (row) => row.id,
            ),
          );
          const count = (primaryMode === "web" ? nextWeb : nextServer).filter(
            (row) => !oldIds.has(row.id),
          ).length;
          newEvents.textContent = count
            ? `Новых событий: ${count} — показать`
            : "События обновились — показать";
        }
        return;
      }
      cachedWebLogs = nextWeb;
      cachedServerLogs = nextServer;
      pendingLogs = null;
      newEvents.hidden = true;
      renderTableRows();
    } catch (e) {
      if (body?.isConnected && version === loadVersion && !background)
        body.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--red); padding:24px;">Ошибка загрузки журнала: ${esc(e.message)}</td></tr>`;
    }
  };
  const renderTableRows = () => {
    const body = document.getElementById("journal-table-body");
    if (!body) return;
    let source = primaryMode === "web" ? cachedWebLogs : cachedServerLogs;

    // Apply subfilters
    if (primaryMode === "web") {
      if (webSubfilter === "AUTH") {
        source = source.filter((x) => x.type === "Авторизация");
      } else if (webSubfilter === "PUNISHMENTS") {
        source = source.filter((x) => x.type === "Наказание");
      } else if (webSubfilter === "REPORTS") {
        source = source.filter((x) => x.type === "Жалобы");
      } else if (webSubfilter === "ROLES") {
        source = source.filter((x) => x.type === "Персонал");
      }
    } else {
      if (serverSubfilter === "COMMANDS") source = source.filter((x) => x.type === "КОМАНДА");
      else if (serverSubfilter === "CHAT") source = source.filter((x) => x.type === "ЧАТ");
    }

    // Apply staff filter in server mode if specified
    if (filterStaff && primaryMode === "server") {
      const fs = filterStaff.toLowerCase();
      source = source.filter(
        (e) => e.actor && e.actor.toLowerCase().includes(fs),
      );
    }

    // Search query filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      source = source.filter(
        (e) =>
          (e.actor && e.actor.toLowerCase().includes(q)) ||
          (e.action && e.action.toLowerCase().includes(q)) ||
          (e.type && e.type.toLowerCase().includes(q)),
      );
    }
    source = applySort(source);
    if (!source.length) {
      body.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-dim); padding:28px;">Записи журнала не найдены</td></tr>`;
      return;
    }
    body.innerHTML = source
      .slice(0, 200)
      .map(
        (row, idx) => `
                <tr>
                    <td class="font-mono" style="font-size:12px; color:var(--text-muted);">${fmtTime(row.time)}</td>
                    <td style="font-weight:700;">
                        <span style="cursor:pointer; color:var(--text-heading);" onclick="window.viewPlayerProfile('${esc(row.actor)}')">${esc(row.actor)}</span>
                    </td>
                    <td><span class="badge ${row.typeClass}">${esc(row.type)}</span></td>
                    <td style="color:var(--text-secondary); line-height:1.4; word-break:break-word;">${esc(row.action)}</td>
                    <td style="text-align:right;">
                        <button type="button" class="secondary btn-sm" data-detail-idx="${idx}">ИНФО</button>
                    </td>
                </tr>
            `,
      )
      .join("");
    body.querySelectorAll("[data-detail-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.detailIdx, 10);
        if (source[idx]) openLogDetailModal(source[idx]);
      });
    });
  };
  const openLogDetailModal = (item) => {
    if (!item) return;
    openModal(`
                <div class="modal-header">
                    <h3>Запись журнала</h3>
                    <button type="button" class="close-btn" data-modal-close="true">${renderSvgIcon("close", "gray", 16)}</button>
                </div>
                <div class="modal-body">
                    <div class="server-stat-list">
                        <div class="server-stat-row">
                            <dt>Время</dt>
                            <dd class="font-mono">${fmtTime(item.time)}</dd>
                        </div>
                        <div class="server-stat-row">
                            <dt>Источник</dt>
                            <dd>${esc(item.actor)}</dd>
                        </div>
                        <div class="server-stat-row">
                            <dt>Категория</dt>
                            <dd><span class="badge ${item.typeClass}">${esc(item.type)}</span></dd>
                        </div>
                    </div>
                    <div style="margin-top:14px; padding:12px 14px; background:var(--card-inner-bg); border:1px solid var(--border); border-radius:var(--radius-sm); font-size:13px; color:var(--text-main); line-height:1.5; overflow-wrap:anywhere;">
                        ${esc(item.action)}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="primary" onclick="window.viewPlayerProfile('${esc(item.actor)}');">Профиль</button>
                    <button type="button" class="secondary" data-modal-close="true">Закрыть</button>
                </div>
            `);
  };

  // Primary Tab Switcher (Web vs Server)
  document.querySelectorAll(".segmented-nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll(".segmented-nav-tab")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      primaryMode = btn.dataset.mode;
      renderSubfilters();
      renderTableHead();
      loadLogs();
    });
  });

  // Subfilters Switcher
  document
    .getElementById("journal-subfilters")
    ?.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-tag-btn");
      if (!btn) return;
      document
        .querySelectorAll("#journal-subfilters .filter-tag-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (primaryMode === "web") {
        webSubfilter = btn.dataset.sub;
      } else {
        serverSubfilter = btn.dataset.sub;
      }
      syncFilterControlsVisibility();
      renderTableRows();
    });

  // Filter Inputs
  document
    .getElementById("journal-filter-staff")
    ?.addEventListener("input", (e) => {
      filterStaff = e.target.value.trim();
      loadLogs();
    });
  document
    .getElementById("journal-filter-action")
    ?.addEventListener("change", (e) => {
      filterActionType = e.target.value;
      loadLogs();
    });
  document
    .getElementById("journal-filter-from")
    ?.addEventListener("change", (e) => {
      filterDateFrom = e.target.value;
      loadLogs();
    });
  document
    .getElementById("journal-filter-to")
    ?.addEventListener("change", (e) => {
      filterDateTo = e.target.value;
      loadLogs();
    });
  document
    .getElementById("journal-reset-filters")
    ?.addEventListener("click", () => {
      filterStaff = "";
      filterActionType = "ALL";
      filterDateFrom = "";
      filterDateTo = "";
      searchQuery = "";
      const isStaff = document.getElementById("journal-filter-staff");
      if (isStaff) isStaff.value = "";
      const isAct = document.getElementById("journal-filter-action");
      if (isAct) isAct.value = "ALL";
      const isFrom = document.getElementById("journal-filter-from");
      if (isFrom) isFrom.value = "";
      const isTo = document.getElementById("journal-filter-to");
      if (isTo) isTo.value = "";
      const isQ = document.getElementById("journal-search-input");
      if (isQ) isQ.value = "";
      loadLogs();
    });

  // Search input
  document
    .getElementById("journal-search-input")
    ?.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim();
      renderTableRows();
    });
  renderSubfilters();
  // Одна кнопка фильтрации: у сайта — категория и поля, у игроков — чат/команды.
  // Журналу администраторов фильтровать нечего: там только команды персонала.
  const searchBox = document.querySelector("#journal-filterbar .ui-filterbar-search");
  let journalDrawer = null;
  if (primaryMode === "web") {
    journalDrawer = createFilterDrawer({
      fields: document.getElementById("journal-filter-fields"),
      anchor: searchBox,
      chipsHost: document.getElementById("journal-filter-chips"),
      closeOnPick: true,
      summary: () => {
        const items = [];
        if (webSubfilter !== "ALL") {
          const active = document.querySelector("#journal-subfilters .filter-tag-btn.active");
          items.push({ label: active?.textContent.trim() || webSubfilter, clear: () => document.querySelector('#journal-subfilters [data-sub="ALL"]')?.click() });
        }
        const staff = document.getElementById("journal-filter-staff");
        if (staff?.value.trim())
          items.push({ label: `Сотрудник: ${staff.value.trim()}`, clear: () => { staff.value = ""; staff.dispatchEvent(new Event("input", { bubbles: true })); } });
        const action = document.getElementById("journal-filter-action");
        if (action && action.value !== "ALL")
          items.push({ label: action.selectedOptions[0]?.textContent.trim() || action.value, clear: () => { action.value = "ALL"; action.dispatchEvent(new Event("change", { bubbles: true })); } });
        for (const [id, text] of [["journal-filter-from", "С"], ["journal-filter-to", "По"]]) {
          const input = document.getElementById(id);
          if (input?.value) items.push({ label: `${text} ${input.value}`, clear: () => { input.value = ""; input.dispatchEvent(new Event("change", { bubbles: true })); } });
        }
        return items;
      },
      onReset: () => {
        document.querySelector('#journal-subfilters [data-sub="ALL"]')?.click();
        document.getElementById("journal-reset-filters")?.click();
      },
    });
    document.getElementById("journal-subfilters").classList.add("ui-filter-options");
  } else {
    document.getElementById("journal-filter-chips")?.remove();
    if (!isAdminMode) {
      // Ряд категорий выносится из скрытого блока полей, иначе меню окажется внутри hidden
      const categories = document.getElementById("journal-subfilters");
      document.getElementById("journal-filterbar").after(categories);
      journalDrawer = filterMenuFromButtons(categories, { anchor: searchBox });
    }
  }
  state.journalDrawer = journalDrawer;
  area.querySelector(".segmented-nav-tabs").hidden = true;
  renderTableHead();
  await loadLogs();

  // Auto-refresh without manual button
  state.pollers["journal_auto_refresh"] = setInterval(() => {
    if (!document.hidden) loadLogs(true);
  }, 10000);
}

// ==========================================================================
// 3. НАКАЗАНИЯ (ЖАЛОБЫ, БАНЫ, АПЕЛЛЯЦИИ DISCORD)
// ==========================================================================
