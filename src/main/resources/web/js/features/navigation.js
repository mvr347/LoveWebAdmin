import {renderPunishments} from "./punishments.js";
import { renderSeparatedCases, renderSeparatedPenalties } from "./separated-workspace.js";
import { captureView, restoreView } from "../core/view-state.js";
import { state } from "../state.js";
import {
  api,
  clearPollers,
  closeAllModals,
  confirmAction,
  esc,
  hasPerm,
  isModeratorRole,
  isSectionVisible,
  openGlobalSearchModal,
  openUserProfileModal,
  renderSvgIcon,
  setToken,
} from "./ui.js";
import {
  applyUserTheme,
  openNotificationsModal,
  updateNotificationsBadge,
} from "./notifications.js";
import { openAdminSettingsModal } from "./settings.js";
import { renderPunishmentsView, updateReportsBadge } from "./moderation.js";
import { renderDashboardView } from "./dashboard.js";
// Secondary routes are lazy-loaded in navigateTo() to reduce initial boot payload.
// ---------- Main Application Layout (Sidebar + Viewport) ----------

export function renderAppLayout() {
  const isMod = isModeratorRole();
  const roleName = state.me.isOwner
    ? "Управляющий"
    : state.me.role || (isMod ? "Модератор" : "Администратор");
  const roleClass = isMod && !state.me.isOwner ? "moderator" : "admin";
  let userPrefs = {};
  try {
    userPrefs =
      typeof state.me.uiPreferences === "string"
        ? JSON.parse(state.me.uiPreferences)
        : state.me.uiPreferences || {};
  } catch (_) {
    userPrefs = {};
  }
  state.app.innerHTML = `
            <div class="app-layout">
                <a class="skip-link" href="#content-area">Перейти к содержимому</a>
                <!-- Left Sidebar -->
                <aside class="app-sidebar ${state.sidebarCollapsed ? "collapsed" : ""}" id="app-sidebar">
                    <div class="sidebar-brand">
                        <div class="sidebar-logo-cube">
                            <img src="${location.pathname.startsWith('/preview/')?'/preview':''}/webadmin.svg" width="28" height="28" alt="">
                        </div>
                        <div class="sidebar-brand-info">
                            <span class="sidebar-brand-name">MINECRAFT</span>
                            <span class="sidebar-brand-sub">WebAdmin</span>
                        </div>
                    </div>

                    <!-- Drill-down Navigation Menu -->
                    <nav class="sidebar-nav" id="sidebar-nav"></nav>

                    <!-- Sidebar Footer -->
                    <div class="sidebar-footer">
                        <button type="button" class="sidebar-user-block" id="sidebar-user-btn" data-tooltip="Настройки администратора и профиль">
                            <span class="sidebar-user-avatar">${esc((state.me.username || "A").substring(0, 2).toUpperCase())}</span>
                            <span class="sidebar-user-meta">
                                <span class="sidebar-user-name">${esc(state.me.username)}</span>
                                <span class="sidebar-user-role">${esc(roleName)}</span>
                            </span>
                        </button>
                        <button type="button" class="sidebar-collapse-btn" id="sidebar-toggle-btn" aria-label="Свернуть или развернуть меню" data-tooltip="Свернуть / развернуть меню">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
                                <path d="M21.25 6.72v10.56a2.97 2.97 0 0 1-2.97 2.97H5.72a2.97 2.97 0 0 1-2.97-2.97V6.72a2.97 2.97 0 0 1 2.97-2.97h12.56a2.97 2.97 0 0 1 2.97 2.97"></path>
                                <path d="M8.5 4.2v15.6"></path>
                            </svg>
                        </button>
                    </div>
                </aside>

                <!-- Main Viewport -->
                <main class="main-viewport">
                    <!-- Topbar -->
                    <header class="topbar">
                        <div class="topbar-left" style="display:flex; align-items:center; gap:10px;">
                            <h1 class="topbar-page-title" id="topbar-page-title">Дашборд</h1>
                        </div>

                        <div class="topbar-center">
                            <button type="button" class="global-search-trigger" aria-label="Быстрый поиск" id="topbar-search-trigger" data-tooltip="Игроки, наказания и обращения (Ctrl+K)">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                                <span>Поиск игроков, наказаний и обращений…</span>
                                <span class="search-shortcut-badge">Ctrl + K</span>
                            </button>
                        </div>

                        <div class="topbar-right" style="display:flex; align-items:center; gap:8px;">
                            <!-- Notifications Bell -->
                            <button type="button" class="topbar-icon-btn" id="topbar-notif-btn" aria-label="Оповещения" data-tooltip="Уведомления персонала">
                                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                                <span class="notif-badge" id="topbar-notif-badge" style="display:none;">0</span>
                            </button>

                            <!-- Theme Toggle Button -->
                            <button type="button" class="topbar-icon-btn" id="topbar-theme-btn" aria-label="Сменить тему" data-tooltip="Сменить тему (Тёмная / Светлая)">
                                <span id="theme-btn-icon">${renderSvgIcon("moon", "violet", 19)}</span>
                            </button>

                            <!-- Admin Settings Button -->
                            <button type="button" class="topbar-icon-btn" id="topbar-settings-btn" aria-label="Настройки панели" data-tooltip="Настройки администратора панели">
                                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                            </button>

                            <div class="status-pill" id="topbar-status-pill">
                                <span class="status-dot" id="server-status-dot"></span>
                                <span id="server-status-text">Онлайн: ...</span>
                            </div>

                            <button type="button" class="topbar-btn logout-btn" id="topbar-logout-btn" data-tooltip="Выйти из системы">
                                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                                ВЫХОД
                            </button>
                        </div>
                    </header>
                    <nav class="compact-section-nav" aria-label="Разделы панели">
                      ${state.SECTIONS.filter(isSectionVisible)
                        .map(
                          (section) =>
                            `<button type="button" data-compact-nav="${section.id}" class="compact-section-link">${esc(section.label)}</button>`,
                        )
                        .join("")}
                    </nav>

                    <!-- Content Body -->
                    <div class="content-area" id="content-area" tabindex="-1">
                        <!-- Active view renders here -->
                    </div>
                </main>
            </div>
        `;

  document.body.classList.toggle("compact-rows",!!userPrefs.compactRows);
  document.body.classList.toggle("reduce-motion",!!userPrefs.reduceMotion);
  // Apply theme from preferences
  const savedTheme =
    state.browserStorage.getItem("wa_theme") || userPrefs.theme || document.documentElement.dataset.theme || "dark";
  applyUserTheme(savedTheme);

  // Theme button click
  document
    .getElementById("topbar-theme-btn")
    ?.addEventListener("click", async () => {
      const isLightNow = document.body.classList.contains("theme-light");
      const newTheme = isLightNow ? "dark" : "light";
      applyUserTheme(newTheme);
      userPrefs.theme = newTheme;
      try {
        await api("PUT", "/api/me/preferences", {
          uiPreferences: userPrefs,
        });
        state.me.uiPreferences = JSON.stringify(userPrefs);
      } catch (_) {}
    });

  // Shift button handlers
  document
    .getElementById("topbar-shift-btn")
    ?.addEventListener("click", toggleMyShift);
  document
    .getElementById("topbar-shift-list-btn")
    ?.addEventListener("click", openStaffOnShiftModal);
  // Notifications button handler
  document
    .getElementById("topbar-notif-btn")
    ?.addEventListener("click", openNotificationsModal);
  updateNotificationsBadge();
  state.globalPollers.notifications &&
    clearInterval(state.globalPollers.notifications);
  state.globalPollers.notifications = setInterval(() => {
    if (!document.hidden) updateNotificationsBadge();
  }, 6000);

  // Admin settings modal button
  document
    .getElementById("topbar-settings-btn")
    ?.addEventListener("click", () =>
      isSectionVisible(state.SECTIONS.find((s) => s.id === "settings"))
        ? navigateTo("settings")
        : openAdminSettingsModal("general"),
    );

  document
    .querySelector(".compact-section-nav")
    ?.addEventListener("click", (event) => {
      const item = event.target.closest("[data-compact-nav]");
      if (item) navigateTo(item.dataset.compactNav);
    });
  renderSidebarNav();

  // Sidebar navigation clicks (supports drill-down categories and Back button)
  document.getElementById("sidebar-nav")?.addEventListener("click", (e) => {
    const accordionBtn = e.target.closest("[data-kumo-accordion]");
    if (accordionBtn) {
      const box = accordionBtn.closest(".kumo-collapsible");
      if (box) {
        const nextOpen = box.getAttribute("data-open") !== "true";
        box.setAttribute("data-open", String(nextOpen));
        state.collapsedSidebarGroups = state.collapsedSidebarGroups || {};
        state.collapsedSidebarGroups[accordionBtn.dataset.kumoAccordion] = !nextOpen;
      }
      return;
    }
    const pinBtn = e.target.closest("[data-pin-section]");
    if (pinBtn) {
      e.stopPropagation();
      togglePinnedSection(pinBtn.dataset.pinSection);
      renderSidebarNav();
      return;
    }
    const backBtn = e.target.closest("[data-nav-back]");
    if (backBtn) {
      state.sidebarCategory = null;
      renderSidebarNav();
      return;
    }
    const catItem = e.target.closest("[data-nav-category]");
    if (catItem) {
      const cat = catItem.dataset.navCategory;
      state.sidebarCategory = cat;
      if (cat === "settings") {
        const firstTab = getVisibleSettingsSubitems()[0]?.id || "settings:server";
        renderSidebarNav();
        navigateTo(firstTab);
      } else {
        renderSidebarNav();
      }
      return;
    }
    const item = e.target.closest(".nav-item");
    if (!item) return;
    const navId = item.dataset.nav;
    if (navId) navigateTo(navId);
  });

  // Sidebar collapse toggle
  document
    .getElementById("sidebar-toggle-btn")
    ?.addEventListener("click", () => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      state.browserStorage.setItem(
        "wa_sidebar_collapsed",
        state.sidebarCollapsed ? "true" : "false",
      );
      const sidebar = document.getElementById("app-sidebar");
      const btn = document.getElementById("sidebar-toggle-btn");
      if (sidebar)
        sidebar.classList.toggle("collapsed", state.sidebarCollapsed);
    });

  // Kumo floating tooltip in collapsed sidebar mode (57px)
  let kumoTip = document.getElementById("kumo-floating-tooltip");
  if (!kumoTip) {
    kumoTip = document.createElement("div");
    kumoTip.id = "kumo-floating-tooltip";
    document.body.appendChild(kumoTip);
  }
  const sidebarEl = document.getElementById("app-sidebar");
  sidebarEl?.addEventListener("mouseover", (e) => {
    if (!sidebarEl.classList.contains("collapsed")) return;
    const target = e.target.closest("[data-tooltip]");
    if (!target) return;
    const rect = target.getBoundingClientRect();
    kumoTip.textContent = target.dataset.tooltip;
    kumoTip.style.top = `${Math.round(rect.top + rect.height / 2 - 14)}px`;
    kumoTip.classList.add("visible");
  });
  sidebarEl?.addEventListener("mouseout", (e) => {
    if (!e.relatedTarget || !sidebarEl.contains(e.relatedTarget)) {
      kumoTip.classList.remove("visible");
    } else if (!e.relatedTarget.closest?.("[data-tooltip]")) {
      kumoTip.classList.remove("visible");
    }
  });

  // Search trigger
  document
    .getElementById("topbar-search-trigger")
    ?.addEventListener("click", openGlobalSearchModal);

  // Logout
  document
    .getElementById("topbar-logout-btn")
    ?.addEventListener("click", () => {
      confirmAction(
        "ВЫХОД ИЗ ПАНЕЛИ",
        "Вы действительно хотите завершить текущую сессию в веб-панели?",
        async () => {
          try {
            await api("POST", "/api/auth/logout");
          } catch (e) {}
          setToken(null);
          clearPollers();
          location.reload();
        },
        "ВЫЙТИ",
      );
    });

  // User profile modal
  document
    .getElementById("sidebar-user-btn")
    ?.addEventListener("click", openUserProfileModal);

  // Start periodic server status monitor for topbar
  startTopbarStatusPoller();

  // Navigate to initially selected section
  const route = new URLSearchParams(location.hash.slice(1));
  const section = route.get("section") || userPrefs.startPage;
  const visible = state.SECTIONS.filter(isSectionVisible);
  if (section && visible.some((s) => s.id === section))
    state.activeNavSection = section;
  else if (!visible.some((s) => s.id === state.activeNavSection))
    state.activeNavSection = visible[0]?.id || "dashboard";
  navigateTo(state.activeNavSection, false);
  const player = route.get("player");
  if (player && /^[A-Za-z0-9_]{1,16}$/.test(player) && hasPerm("VIEW_PLAYERS"))
    window.viewPlayerProfile(player);
}
let historyInstalled = false;
export function installHistoryNavigation() {
  if (historyInstalled) return;
  historyInstalled = true;
  window.addEventListener("popstate", () => {
    if (!state.me) return;
    const route = new URLSearchParams(location.hash.slice(1));
    const section = route.get("section") || "dashboard";
    if (state.SECTIONS.some((s) => s.id === section && isSectionVisible(s)))
      navigateTo(section, false);
    const player = route.get("player");
    if (
      player &&
      /^[A-Za-z0-9_]{1,16}$/.test(player) &&
      hasPerm("VIEW_PLAYERS")
    )
      window.viewPlayerProfile(player);
  });
}
export function startTopbarStatusPoller() {
  const updateStatus = async () => {
    try {
      const s = await api("GET", "/api/stats");
      const dot = document.getElementById("server-status-dot");
      const text = document.getElementById("server-status-text");
      if (text && s) {
        const tps = s.tps && s.tps.length ? s.tps[0].toFixed(1) : "20.0";
        text.textContent = `Онлайн: ${s.onlinePlayers}/${s.maxPlayers} • TPS ${tps}`;
        if (dot) {
          dot.className = "status-dot";
          if (parseFloat(tps) < 16) dot.classList.add("danger");
          else if (parseFloat(tps) < 18.5) dot.classList.add("warning");
        }
      }
    } catch (e) {
      // Ignore topbar polling errors
    }
    updateReportsBadge();
  };
  updateStatus();
  state.globalPollers.status && clearInterval(state.globalPollers.status);
  state.globalPollers.status = setInterval(() => {
    if (!document.hidden) updateStatus();
  }, 5000);
}
function getVisibleSettingsSubitems() {
  const items = [
    { id: "settings:server", tab: "server", label: "Сайт и сессии", perm: "MANAGE_PANEL_SETTINGS", icon: renderSvgIcon("server", "violet", 16) },
    { id: "settings:panel-security", tab: "panel-security", label: "Правила входа", perm: "MANAGE_SECURITY_SETTINGS", icon: renderSvgIcon("shield", "green", 16) },
    { id: "settings:blacklist", tab: "blacklist", label: "Команды веб-консоли", perm: "MANAGE_SECURITY_SETTINGS", icon: renderSvgIcon("ban", "red", 16) },
    { id: "settings:discord", tab: "discord", label: "Бот и обращения", perm: "MANAGE_INTEGRATIONS", icon: renderSvgIcon("bell", "violet", 16) },
    { id: "settings:preview", tab: "preview", label: "Preview и тесты", perm: "MANAGE_PREVIEW", icon: renderSvgIcon("zap", "violet", 16) },
    { id: "settings:maintenance", tab: "maintenance", label: "Обслуживание панели", perm: "MANAGE_MAINTENANCE", icon: renderSvgIcon("wrench", "gray", 16) },
    { id: "settings:danger", tab: "danger", label: "Служебные действия", ownerOnly: true, icon: renderSvgIcon("alert", "red", 16) },
  ];
  return items.filter((item) => {
    if (item.ownerOnly) return Boolean(state.me?.isOwner);
    return state.me?.isOwner || hasPerm(item.perm);
  });
}

const SIDEBAR_BACK_ARROW = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`;
const PIN_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;

function readStorageList(key) {
  try {
    const raw = state.browserStorage?.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordRecentSection(sectionId) {
  if (!sectionId || sectionId === "settings" || sectionId === "dashboard") return;
  const pinned = readStorageList("wa_pinned_sections");
  if (pinned.includes(sectionId)) return;
  const recent = readStorageList("wa_recent_sections").filter((id) => id !== sectionId);
  recent.unshift(sectionId);
  try {
    state.browserStorage?.setItem("wa_recent_sections", JSON.stringify(recent.slice(0, 3)));
  } catch {}
}

function togglePinnedSection(sectionId) {
  const pinned = readStorageList("wa_pinned_sections");
  const next = pinned.includes(sectionId)
    ? pinned.filter((id) => id !== sectionId)
    : [sectionId, ...pinned].slice(0, 4);
  try {
    state.browserStorage?.setItem("wa_pinned_sections", JSON.stringify(next));
  } catch {}
}

export function renderSidebarNav() {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;
  const cat = state.sidebarCategory;
  const settingsItems = getVisibleSettingsSubitems();
  const activeTab = state.activeSettingsTab || settingsItems[0]?.tab || "server";

  const rootSections = [];
  for (const s of state.SECTIONS || []) {
    if (!isSectionVisible(s)) continue;
    if (s.id === "settings") {
      rootSections.push({ ...s, category: "settings" });
      continue;
    }
    rootSections.push(s);
  }

  const pinnedIds = readStorageList("wa_pinned_sections");
  const recentIds = readStorageList("wa_recent_sections").filter((id) => !pinnedIds.includes(id));
  const quickIds = [...pinnedIds, ...recentIds].slice(0, 4);
  const quickSections = quickIds
    .map((id) => rootSections.find((s) => s.id === id && !s.category))
    .filter(Boolean);

  const recentsHtml = quickSections.length
    ? `<div class="sidebar-recents-block">
        <div class="nav-section-title">Недавние</div>
        ${quickSections
          .map((s) => {
            const isPinned = pinnedIds.includes(s.id);
            const isActive = s.id === state.activeNavSection;
            return `<div class="sidebar-recent-row">
              <button type="button" class="nav-item ${isActive ? "active" : ""}" data-nav="${s.id}" ${isActive ? 'aria-current="page"' : ""} data-tooltip="${esc(s.label)}">
                <span class="nav-icon">${s.icon}</span>
                <span class="nav-label">${esc(s.label)}</span>
              </button>
              <button type="button" class="sidebar-pin-btn ${isPinned ? "pinned" : ""}" data-pin-section="${s.id}" aria-label="${isPinned ? "Открепить" : "Закрепить"}" data-tooltip="${isPinned ? "Открепить" : "Закрепить"}">${PIN_ICON}</button>
            </div>`;
          })
          .join("")}
      </div>`
    : "";

  const groupedSections = [];
  for (const s of rootSections) {
    const gName = s.group || "Панель";
    let grp = groupedSections.find((g) => g.name === gName);
    if (!grp) {
      grp = { name: gName, items: [] };
      groupedSections.push(grp);
    }
    grp.items.push(s);
  }
  const collapsedGroups = state.collapsedSidebarGroups || {};
  const chevronSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 256 256" class="kumo-chevron" aria-hidden="true"><path d="M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"></path></svg>`;

  const rootHtml = `${recentsHtml}${groupedSections
    .map((grp) => {
      const isOpen = !collapsedGroups[grp.name];
      const itemsHtml = grp.items
        .map((s) => {
          const isActive = s.id === state.activeNavSection;
          const keyShortcut = s.num === 10 ? "0" : s.num;
          const attrs = s.category
            ? `data-nav-category="${s.category}"`
            : `data-nav="${s.id}"`;
          return `<button type="button" class="nav-item ${isActive ? "active" : ""}" ${attrs} ${isActive && !s.category ? 'aria-current="page"' : ""} data-tooltip="${esc(s.label)}${keyShortcut !== undefined ? ` (Клавиша: ${keyShortcut})` : ""}">
            <span class="nav-icon">${s.icon}</span>
            <span class="nav-label">${esc(s.label)}</span>
            ${s.id === "punishments" || s.id === "reports" ? '<span class="nav-counter-badge" id="reports-pending-badge" style="display:none;">0</span>' : ""}
            ${s.category ? '<span class="nav-chevron">›</span>' : keyShortcut !== undefined ? `<span class="nav-key-badge">${keyShortcut}</span>` : ""}
          </button>`;
        })
        .join("");
      return `<div class="kumo-collapsible" data-open="${isOpen}">
        <button type="button" class="kumo-collapsible-trigger" data-kumo-accordion="${esc(grp.name)}">
          <span>${esc(grp.name)}</span>
          ${chevronSvg}
        </button>
        <div class="kumo-collapsible-content">
          <div class="kumo-collapsible-inner">
            <div class="kumo-collapsible-list">
              <span class="kumo-guide-line" aria-hidden="true"></span>
              ${itemsHtml}
            </div>
          </div>
        </div>
      </div>`;
    })
    .join("")}`;

  const settingsHtml = `
    <div class="sidebar-category-head">
      <button type="button" class="sidebar-back-btn" data-nav-back aria-label="Назад" data-tooltip="Назад">${SIDEBAR_BACK_ARROW}</button>
      <div class="sidebar-category-title">Настройки панели</div>
    </div>
    ${settingsItems
      .map((s) => {
        const isActive = state.activeNavSection === "settings" && activeTab === s.tab;
        return `<button type="button" class="nav-item ${isActive ? "active" : ""}" data-nav="${s.id}" ${isActive ? 'aria-current="page"' : ""} data-tooltip="${esc(s.label)}">
          <span class="nav-icon">${s.icon}</span>
          <span class="nav-label">${esc(s.label)}</span>
        </button>`;
      })
      .join("")}`;

  let track = nav.querySelector(".sidebar-views-track");
  if (!track) {
    nav.innerHTML = `<div class="sidebar-views-track"><div class="sidebar-view" data-sidebar-view="root"></div><div class="sidebar-view" data-sidebar-view="settings"></div></div>`;
    track = nav.querySelector(".sidebar-views-track");
  }
  const rootPane = track.querySelector('[data-sidebar-view="root"]');
  const settingsPane = track.querySelector('[data-sidebar-view="settings"]');
  if (rootPane) rootPane.innerHTML = rootHtml;
  if (settingsPane) settingsPane.innerHTML = settingsHtml;
  track.classList.toggle("in-settings", cat === "settings");
}

export async function navigateTo(sectionId, recordHistory = true) {
  let settingsTab = null;
  if (typeof sectionId === "string" && sectionId.startsWith("settings:")) {
    settingsTab = sectionId.slice("settings:".length);
    sectionId = "settings";
  }
  if(sectionId === "punishments") sectionId="restrictions";
  if(sectionId === "bans"){state.punishmentWorkspace={...(state.punishmentWorkspace||{}),kind:"ban",stage:"active",page:0,query:"",actor:"",from:"",to:""};sectionId="restrictions";}
  const target = state.SECTIONS.find((s) => s.id === sectionId);
  if(!target)return;
  if (target && !isSectionVisible(target)) return;
  closeAllModals();
  captureView();
  if (recordHistory)
    history.pushState(
      {
        section: sectionId,
      },
      "",
      "#section=" + encodeURIComponent(sectionId),
    );
  clearPollers();
  state.activeNavSection = sectionId;
  recordRecentSection(sectionId);
  if (sectionId === "settings") {
    state.sidebarCategory = "settings";
    state.activeSettingsTab = settingsTab || state.activeSettingsTab || getVisibleSettingsSubitems()[0]?.tab || "server";
  } else {
    state.sidebarCategory = null;
  }
  renderSidebarNav();

  // Update active class in sidebar and compact nav
  document
    .querySelectorAll(
      "#sidebar-nav .nav-item,.compact-section-nav [data-compact-nav]",
    )
    .forEach((el) => {
      const navVal = el.dataset.nav || el.dataset.compactNav;
      const isMatch =
        navVal === sectionId ||
        (sectionId === "settings" && navVal === `settings:${state.activeSettingsTab}`) ||
        (el.dataset.nav === "punishments" &&
          (sectionId === "bans" || sectionId === "reports")) ||
        (el.dataset.nav === "staff" && sectionId === "admins");
      el.classList.toggle("active", isMatch);
      if (isMatch) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });

  // Update topbar page title on the left
  const topbarTitle = document.getElementById("topbar-page-title");
  if (topbarTitle) {
    const sec = state.SECTIONS.find((s) => s.id === sectionId);
    if (sec) {
      topbarTitle.textContent = sec.label;
    } else if (sectionId === "bans") {
      topbarTitle.textContent = "Список блокировок";
    } else if (sectionId === "reports") {
      topbarTitle.textContent = "Жалобы игроков";
    } else {
      topbarTitle.textContent = "Панель управления";
    }
  }
  const area = document.getElementById("content-area");
  if (!area) return;
  switch (sectionId) {
    case "dashboard":
      await renderDashboardView();
      break;
    case "journal": {
      const { renderJournalView } = await import("./journal.js");
      await renderJournalView("server");
      break;
    }
    case "admin-logs": {
      const { renderJournalView } = await import("./journal.js");
      await renderJournalView("admin");
      break;
    }
    case "punishments":
      await renderSeparatedCases(area,"report");
      break;
    case "bans":
      await renderPunishmentsView("bans");
      break;
    case "reports":
      await renderSeparatedCases(area,"report");
      break;
    case "appeals":
      await renderSeparatedCases(area,"appeal");
      break;
    case "support":
      await renderSeparatedCases(area,"support");
      break;
    case "penalty-history":
      await renderPunishments(area,true);
      break;
    case "anticheat": {
      const { renderAnticheatView } = await import("./vesuvio.js");
      await renderAnticheatView();
      break;
    }
    case "chat-filter": {
      const { renderChatFilterView } = await import("./chatfilter.js");
      await renderChatFilterView();
      break;
    }
    case "server": {
      const { renderServerView } = await import("./server.js");
      await renderServerView();
      break;
    }
    case "web-journal": {
      const { renderJournalView } = await import("./journal.js");
      await renderJournalView("web");
      break;
    }
    case "game-auth": {
      const { renderAuthView } = await import("./loveauth.js");
      await renderAuthView("game");
      break;
    }
    case "auth": {
      const { renderAuthView } = await import("./loveauth.js");
      await renderAuthView();
      break;
    }
    case "staff":
    case "admins": {
      const { renderStaffView } = await import("./staff.js");
      await renderStaffView();
      break;
    }
    case "restrictions": {
      const { renderRestrictions } = await import("./restrictions.js");
      await renderPunishments(area);
      break;
    }
    case "settings": {
      const { renderSettingsHome } = await import("./settings-home.js");
      renderSettingsHome(state.activeSettingsTab);
      break;
    }
    case "content": {
      const { renderContentEditor } = await import("./content-editor.js");
      await renderContentEditor();
      break;
    }
    case "database": {
      const { renderDatabaseView } = await import("./database.js");
      await renderDatabaseView();
      break;
    }
    default:
      await renderDashboardView();
      break;
  }
  await restoreView(sectionId);
}
export function exposeNavigateTo() {
  window.navigateTo = navigateTo;

  // ==========================================================================
  // 1. ДАШБОРД (НАСТРАИВАЕМЫЙ С ПРЕСЕТАМИ)
  // ==========================================================================
}
