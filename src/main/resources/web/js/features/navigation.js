import { applyDesign, startExperienceBar } from "../core/design.js";
import { swapContent } from "../core/transition.js";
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
  playerAvatarUrl,
  renderSvgIcon,
  setToken,
} from "./ui.js";
import {
  applyUserTheme,
  openNotificationsModal,
  updateNotificationsBadge,
} from "./notifications.js";
import { openAdminSettingsModal } from "./settings.js";
import { savePreferences } from "./appearance.js";
import { renderPunishmentsView, updateReportsBadge, paintReportsBadge } from "./moderation.js";
import { renderDashboardView } from "./dashboard.js";
import { showSkeleton, hideSkeleton } from "../core/loading.js";
import {
  installSubsectionSwitch,
  paintSubsections,
  rememberSubsection,
  renderNavBranch,
  routeHash,
  routeOf,
  subsectionsOf,
  toggleBranch,
} from "./subsections.js";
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
                        <button type="button" class="sidebar-brand-cube-btn" id="sidebar-brand-home" aria-label="Главное меню" data-tooltip="WebAdmin — Главное меню">
                            <img src="${location.pathname.startsWith('/preview/')?'/preview':''}/webadmin.svg" width="28" height="28" alt="">
                        </button>
                        <div class="sidebar-brand-info sidebar-hide-collapsed">
                            <span class="sidebar-brand-name">WebAdmin</span>
                            <span class="sidebar-brand-sub">${esc(roleName)}</span>
                        </div>
                    </div>

                    <!-- Kumo Two-Level Sliding Navigation -->
                    <nav class="sidebar-nav" id="sidebar-nav"></nav>

                    <!-- Sticky Sidebar Footer (Kumo) -->
                    <div class="sidebar-footer">
                        <button type="button" class="sidebar-collapse-btn" id="sidebar-toggle-btn" aria-label="Свернуть или развернуть меню" data-tooltip="Свернуть / развернуть панель">
                            <svg data-icon="sidebar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
                                <path d="M21.25 6.72v10.56a2.97 2.97 0 0 1-2.97 2.97H5.72a2.97 2.97 0 0 1-2.97-2.97V6.72a2.97 2.97 0 0 1 2.97-2.97h12.56a2.97 2.97 0 0 1 2.97 2.97"></path>
                                <path d="M8.5 4.2v15.6"></path>
                            </svg>
                        </button>
                        <button type="button" class="sidebar-user-block sidebar-hide-collapsed" id="sidebar-user-btn" data-tooltip="Настройки администратора и профиль">
                            <img class="sidebar-user-head" src="${playerAvatarUrl(state.me.username)}" width="22" height="22" alt="">
                            <span class="sidebar-user-name">${esc(state.me.username)}</span>
                        </button>
                    </div>
                </aside>

                <!-- Main Viewport -->
                <main class="main-viewport">
                    <!-- Topbar -->
                    <header class="topbar">
                        <div class="topbar-left cf-breadcrumbs" style="display:flex; align-items:center; gap:8px;">
                            <button type="button" class="cf-crumb-root" id="breadcrumb-root-btn">WebAdmin</button>
                            <span class="cf-crumb-sep" aria-hidden="true">/</span>
                            <button type="button" class="cf-crumb-cat" id="breadcrumb-category">Дашборд</button>
                            <span class="cf-crumb-sep" aria-hidden="true">/</span>
                            <h1 class="topbar-page-title cf-crumb-current" id="topbar-page-title">Дашборд</h1>
                        </div>

                        <div class="topbar-center">
                            <button type="button" class="global-search-trigger" aria-label="Быстрый поиск" id="topbar-search-trigger" data-tooltip="Игроки, наказания и обращения (Ctrl+K)">
                                <svg data-icon="search" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                                <span>Поиск по панели</span>
                                <span class="search-shortcut-badge">Ctrl + K</span>
                            </button>
                        </div>

                        <div class="topbar-right" style="display:flex; align-items:center; gap:8px;">
                            <div class="status-pill" id="topbar-status-pill">
                                <span class="status-dot" id="server-status-dot"></span>
                                <span id="server-status-text">Онлайн: —</span>
                            </div>

                            <!-- Notifications Bell -->
                            <button type="button" class="topbar-icon-btn" id="topbar-notif-btn" aria-label="Оповещения" data-tooltip="Уведомления персонала">
                                <svg data-icon="bell" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                                <span class="notif-badge" id="topbar-notif-badge" style="display:none;">0</span>
                            </button>

                            <!-- Theme Toggle Button -->
                            <button type="button" class="topbar-icon-btn" id="topbar-theme-btn" aria-label="Сменить тему" data-tooltip="Сменить тему (Тёмная / Светлая)">
                                <span id="theme-btn-icon">${renderSvgIcon("moon", "violet", 19)}</span>
                            </button>

                            <!-- Admin Settings Button -->
                            <button type="button" class="topbar-icon-btn" id="topbar-settings-btn" aria-label="Настройки панели" data-tooltip="Настройки администратора панели">
                                <svg data-icon="gear" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                            </button>

                            <button type="button" class="topbar-icon-btn logout-btn" id="topbar-logout-btn" aria-label="Выйти из системы" data-tooltip="Выйти из системы">
                                <svg data-icon="logout" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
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
                    <!-- Подразделы: телефон и свёрнутое боковое меню -->
                    <div class="subsection-switch" id="subsection-switch" data-open="false" hidden></div>

                    <!-- Content Body -->
                    <div class="ui-loading-status" id="content-loading-status" role="status"></div>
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

  const design = applyDesign(userPrefs.design || state.browserStorage.getItem("wa_design"));
  try {
    state.browserStorage.setItem("wa_design", design);
  } catch {}

  // Theme button click
  document
    .getElementById("topbar-theme-btn")
    ?.addEventListener("click", async () => {
      const isLightNow = document.body.classList.contains("theme-light");
      const newTheme = isLightNow ? "dark" : "light";
      applyUserTheme(newTheme);
      try {
        await savePreferences({ theme: newTheme });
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
  installSubsectionSwitch(navigateTo, {
    // Разделы настроек живут не в общем реестре, но с телефона нужны так же.
    settings: () => ({ items: getVisibleSettingsSubitems().map((item) => ({ id: item.tab, label: item.label })), active: state.activeSettingsTab }),
  });
  renderSidebarNav();

  document.getElementById("sidebar-brand-home")?.addEventListener("click", () => {
    state.sidebarCategory = null;
    renderSidebarNav();
    navigateTo("dashboard");
  });

  document.getElementById("breadcrumb-root-btn")?.addEventListener("click", () => {
    state.sidebarCategory = null;
    renderSidebarNav();
    navigateTo("dashboard");
  });

  // Средняя крошка («Журнал», «Сервер», «Сайт») возвращает на начало своей категории
  // и раскрывает свёрнутое боковое меню, чтобы было видно, где пользователь находится.
  document.getElementById("breadcrumb-category")?.addEventListener("click", () => {
    const cat = state.sidebarCategory;
    if (state.sidebarCollapsed) {
      state.sidebarCollapsed = false;
      state.browserStorage.setItem("wa_sidebar_collapsed", "false");
      document.getElementById("app-sidebar")?.classList.remove("collapsed");
    }
    if (!cat) {
      navigateTo("dashboard");
      return;
    }
    renderSidebarNav();
    const first = document.querySelector(
      '#sidebar-nav [data-sidebar-view="subpanel"] .kumo-collapsible [data-nav]',
    )?.dataset.nav;
    if (first && first !== state.activeNavSection) navigateTo(first);
    else document.querySelector('#sidebar-nav [data-sidebar-view="subpanel"] [data-nav].active')?.focus();
  });

  // Sidebar navigation clicks (supports Kumo accordions, sliding categories, search, pin, and Back)
  document.getElementById("sidebar-nav")?.addEventListener("click", (e) => {
    if (e.target.closest("[data-kumo-search]")) {
      openGlobalSearchModal();
      return;
    }
    const accordionBtn = e.target.closest("[data-kumo-accordion]");
    if (accordionBtn) {
      const box = accordionBtn.closest(".kumo-collapsible");
      const inSubpanel = Boolean(accordionBtn.closest('[data-sidebar-view="subpanel"]'));
      if (box) {
        if (inSubpanel) {
          const subPane = accordionBtn.closest('[data-sidebar-view="subpanel"]');
          subPane?.querySelectorAll(".kumo-collapsible").forEach((sib) => {
            const isTarget = sib === box;
            sib.setAttribute("data-open", String(isTarget));
            const sibId = sib.querySelector("[data-kumo-accordion]")?.dataset.kumoAccordion;
            if (sibId) {
              state.collapsedSidebarGroups = state.collapsedSidebarGroups || {};
              state.collapsedSidebarGroups[sibId] = !isTarget;
            }
          });
          const firstRoute = box.dataset.firstRoute;
          if (firstRoute && firstRoute !== state.activeNavSection) {
            navigateTo(firstRoute);
          }
        } else {
          const nextOpen = box.getAttribute("data-open") !== "true";
          box.setAttribute("data-open", String(nextOpen));
          state.collapsedSidebarGroups = state.collapsedSidebarGroups || {};
          state.collapsedSidebarGroups[accordionBtn.dataset.kumoAccordion] = !nextOpen;
        }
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
      renderSidebarNav();
      if (SECTION_TO_KUMO_CAT[state.activeNavSection] !== cat) {
        const firstRoute = document.querySelector('#sidebar-nav [data-sidebar-view="subpanel"] .kumo-collapsible [data-nav]')?.dataset.nav;
        if (firstRoute) navigateTo(firstRoute);
      }
      return;
    }
    const item = e.target.closest(".nav-item");
    if (!item) return;
    const branch = item.matches(".nav-branch-trigger") && item.closest("[data-nav-branch]");
    // Стрелка только раскрывает список; повторное нажатие на открытый раздел сворачивает его.
    if (branch && (e.target.closest("[data-branch-arrow]") || item.dataset.nav === state.activeNavSection)) {
      toggleBranch(branch);
      return;
    }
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
      resizeSidebar(document.getElementById("app-sidebar"), state.sidebarCollapsed);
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
        "Выйти",
      );
    });

  // User profile modal
  document
    .getElementById("sidebar-user-btn")
    ?.addEventListener("click", openUserProfileModal);

  // Navigate to initially selected section
  const route = new URLSearchParams(location.hash.slice(1));
  const section = route.get("section") || userPrefs.startPage;
  const visible = state.SECTIONS.filter(isSectionVisible);
  const tab = route.get("tab");
  if (section && visible.some((s) => s.id === section))
    state.activeNavSection = section;
  else if (!visible.some((s) => s.id === state.activeNavSection))
    state.activeNavSection = visible[0]?.id || "dashboard";
  navigateTo(tab && state.activeNavSection === section ? `${section}:${tab}` : state.activeNavSection, false);
  // After the first navigation: it cancels reads still in flight, and the status stayed empty for 5 seconds.
  startTopbarStatusPoller();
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
      navigateTo(route.get("tab") ? `${section}:${route.get("tab")}` : section, false);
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
        text.textContent = `Онлайн: ${s.onlinePlayers}/${s.maxPlayers}`;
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
    { id: "settings:appearance", tab: "appearance", label: "Оформление", everyone: true, icon: renderSvgIcon("palette", "violet", 16) },
    { id: "settings:server", tab: "server", label: "Сайт и сессии", perm: "MANAGE_PANEL_SETTINGS", icon: renderSvgIcon("server", "violet", 16) },
    { id: "settings:panel-security", tab: "panel-security", label: "Правила входа", perm: "MANAGE_SECURITY_SETTINGS", icon: renderSvgIcon("shield", "green", 16) },
    { id: "settings:chatfilter", tab: "chatfilter", label: "Фильтр чата", perm: "VIEW_CHATFILTER", icon: renderSvgIcon("message", "violet", 16) },
    { id: "settings:blacklist", tab: "blacklist", label: "Команды веб-консоли", perm: "MANAGE_SECURITY_SETTINGS", icon: renderSvgIcon("ban", "red", 16) },
    { id: "settings:discord", tab: "discord", label: "Бот и обращения", perm: "MANAGE_INTEGRATIONS", icon: renderSvgIcon("bell", "violet", 16) },
    { id: "settings:preview", tab: "preview", label: "Центр проверок", perm: "MANAGE_PREVIEW", icon: renderSvgIcon("zap", "violet", 16) },
    { id: "settings:maintenance", tab: "maintenance", label: "Обслуживание панели", perm: "MANAGE_MAINTENANCE", icon: renderSvgIcon("wrench", "gray", 16) },
    { id: "settings:danger", tab: "danger", label: "Служебные действия", ownerOnly: true, icon: renderSvgIcon("alert", "red", 16) },
  ];
  return items.filter((item) => {
    if (item.ownerOnly) return Boolean(state.me?.isOwner);
    return item.everyone || state.me?.isOwner || hasPerm(item.perm);
  });
}

const SIDEBAR_BACK_ARROW = `<svg width="15" height="15" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M232,200a8,8,0,0,1-16,0,88.1,88.1,0,0,0-88-88H51.31l34.35,34.34a8,8,0,0,1-11.32,11.32l-48-48a8,8,0,0,1,0-11.32l48-48A8,8,0,0,1,85.66,61.66L51.31,96H128A104.11,104.11,0,0,1,232,200Z"></path></svg>`;
const PIN_ICON = `<svg data-icon="pin" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
const KUMO_CHEVRON = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 256 256" class="kumo-chevron" aria-hidden="true"><path d="M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"></path></svg>`;
const KUMO_RIGHT_ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 256 256" class="kumo-cat-arrow" aria-hidden="true"><path d="M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"></path></svg>`;

const SECTION_TO_KUMO_CAT = {
  journal: "journal",
  "admin-logs": "journal",
  "web-journal": "journal",
  "penalty-history": "journal",
  "case-archive": "journal",
  "game-auth": "server",
  anticheat: "server",
  "chat-filter": "server",
  restrictions: "server",
  reports: "server",
  appeals: "server",
  support: "server",
  server: "server",
  content: "server",
  staff: "site",
  auth: "site",
  settings: "site",
};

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

function renderKumoSearchBtn() {
  return `<button type="button" class="kumo-search-btn" data-kumo-search data-tooltip="Быстрый поиск (Ctrl+K)">
    <svg data-icon="search" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
    <span class="sidebar-hide-collapsed kumo-search-text">Поиск</span>
    <kbd class="sidebar-hide-collapsed kumo-search-kbd">Ctrl K</kbd>
  </button>`;
}

function renderKumoAccordion(id, label, iconHtml, itemsHtml, defaultOpen = true, firstRoute = "") {
  const collapsedGroups = state.collapsedSidebarGroups || {};
  const isOpen = collapsedGroups[id] === undefined ? defaultOpen : !collapsedGroups[id];
  return `<div class="kumo-collapsible" data-open="${isOpen}" ${firstRoute ? `data-first-route="${esc(firstRoute)}"` : ""}>
    <button type="button" class="kumo-collapsible-trigger" data-kumo-accordion="${esc(id)}" data-tooltip="${esc(label)}">
      <span class="nav-icon">${iconHtml}</span>
      <span class="sidebar-hide-collapsed kumo-trigger-label">${esc(label)}</span>
      ${KUMO_CHEVRON}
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
}

export function renderSidebarNav(force = false) {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;
  const cat = state.sidebarCategory;
  const visibleMap = new Map();
  for (const s of state.SECTIONS || []) {
    if (isSectionVisible(s)) visibleMap.set(s.id, s);
  }
  const settingsItems = getVisibleSettingsSubitems();
  const activeTab = state.activeSettingsTab || settingsItems[0]?.tab || "server";

  const makeLink = (s, customLabel = null) => {
    if (!s) return "";
    const isActive = s.id === state.activeNavSection;
    const keyShortcut = s.num === 10 ? "0" : s.num;
    if (subsectionsOf(s.id).length > 1)
      return renderNavBranch(s.id, customLabel || s.label, `${customLabel || s.label}${keyShortcut !== undefined ? ` (Клавиша: ${keyShortcut})` : ""}`);
    return `<button type="button" class="nav-item ${isActive ? "active" : ""}" data-nav="${s.id}" ${isActive ? 'aria-current="page"' : ""} data-tooltip="${esc(customLabel || s.label)}${keyShortcut !== undefined ? ` (Клавиша: ${keyShortcut})` : ""}">
      <span class="nav-label">${esc(customLabel || s.label)}</span>
      ${s.id === "punishments" || s.id === "reports" ? '<span class="nav-counter-badge" id="reports-pending-badge" style="display:none;">0</span>' : ""}
    </button>`;
  };

  // Level 0: Root (4 categories from voidcore_minecraft.html + Recents)
  const dashItems = [visibleMap.get("dashboard"), visibleMap.get("database")].filter(Boolean);
  const dashAccordion = dashItems.length
    ? renderKumoAccordion(
        "dash",
        "Дашборд",
        visibleMap.get("dashboard")?.icon || renderSvgIcon("zap", "violet", 16),
        dashItems.map((s) => makeLink(s, s.id === "database" ? "Информация" : "Дашборд")).join(""),
        true,
      )
    : "";

  const hasJournal = ["journal", "admin-logs", "web-journal", "penalty-history", "case-archive"].some((id) => visibleMap.has(id));
  const hasServer = ["game-auth", "anticheat", "chat-filter", "restrictions", "reports", "appeals", "support", "server", "content"].some((id) => visibleMap.has(id));
  const hasSite = ["staff", "auth", "settings"].some((id) => visibleMap.has(id));

  const pinnedIds = readStorageList("wa_pinned_sections");
  const recentIds = readStorageList("wa_recent_sections").filter((id) => !pinnedIds.includes(id));
  const quickSections = [...pinnedIds, ...recentIds]
    .slice(0, 4)
    .map((id) => visibleMap.get(id))
    .filter(Boolean);

  const recentsHtml = quickSections.length
    ? `<div class="sidebar-recents-block sidebar-hide-collapsed">
        <div class="nav-section-title">Недавние разделы</div>
        ${quickSections
          .map((s) => {
            const isPinned = pinnedIds.includes(s.id);
            return `<div class="sidebar-recent-row">
              <button type="button" class="nav-item" data-nav="${s.id}" data-tooltip="${esc(s.label)}">
                <span class="nav-icon">${s.icon}</span>
                <span class="nav-label">${esc(s.label)}</span>
              </button>
              <button type="button" class="sidebar-pin-btn ${isPinned ? "pinned" : ""}" data-pin-section="${s.id}" aria-label="${isPinned ? "Открепить" : "Закрепить"}" data-tooltip="${isPinned ? "Открепить" : "Закрепить"}">${PIN_ICON}</button>
            </div>`;
          })
          .join("")}
      </div>`
    : "";

  const rootHtml = `
    ${renderKumoSearchBtn()}
    <div class="sidebar-hide-collapsed nav-section-title">Навигация</div>
    ${dashAccordion}
    ${hasJournal ? `<button type="button" class="nav-item" data-nav-category="journal" data-tooltip="Журнал"><span class="nav-icon">${renderSvgIcon("fileText", "violet", 16)}</span><span class="nav-label">Журнал</span>${KUMO_RIGHT_ARROW}</button>` : ""}
    ${hasServer ? `<button type="button" class="nav-item" data-nav-category="server" data-tooltip="Сервер"><span class="nav-icon">${renderSvgIcon("server", "violet", 16)}</span><span class="nav-label">Сервер</span>${KUMO_RIGHT_ARROW}</button>` : ""}
    ${hasSite ? `<button type="button" class="nav-item" data-nav-category="site" data-tooltip="Сайт"><span class="nav-icon">${renderSvgIcon("globe", "violet", 16)}</span><span class="nav-label">Сайт</span>${KUMO_RIGHT_ARROW}</button>` : ""}
    ${recentsHtml}
  `;

  // Level 1: Subpanel (journal / server / site) — exclusive accordions
  let subHtml = "";
  if (cat === "journal") {
    const srvLogs = [visibleMap.get("journal"), visibleMap.get("admin-logs")].filter(Boolean);
    const siteLogs = [visibleMap.get("web-journal"), visibleMap.get("penalty-history"), visibleMap.get("case-archive")].filter(Boolean);
    const activeInSite = ["web-journal", "penalty-history", "case-archive"].includes(state.activeNavSection);
    subHtml = `<div class="sidebar-hide-collapsed kumo-cat-label">Категория: Журнал</div>
      ${srvLogs.length ? renderKumoAccordion("log-srv", "Журнал сервера", renderSvgIcon("terminal", "violet", 16), srvLogs.map((s) => makeLink(s, s.id === "journal" ? "Игроки" : "Администраторы")).join(""), !activeInSite, srvLogs[0].id) : ""}
      ${siteLogs.length ? renderKumoAccordion("log-site", "Журнал сайта", renderSvgIcon("fileText", "violet", 16), siteLogs.map((s) => makeLink(s, s.id === "web-journal" ? "Сотрудники" : s.id === "case-archive" ? "Архив обращений" : "Наказания")).join(""), activeInSite, siteLogs[0].id) : ""}`;
  } else if (cat === "server") {
    const secItems = [visibleMap.get("game-auth"), visibleMap.get("anticheat"), visibleMap.get("chat-filter")].filter(Boolean);
    const modItems = [visibleMap.get("restrictions"), visibleMap.get("penalty-history")].filter(Boolean);
    const supItems = [visibleMap.get("reports"), visibleMap.get("appeals"), visibleMap.get("support")].filter(Boolean);
    const extraItems = [visibleMap.get("server"), visibleMap.get("content")].filter(Boolean);
    const activeInMod = ["restrictions", "penalty-history"].includes(state.activeNavSection);
    const activeInSup = ["reports", "appeals", "support"].includes(state.activeNavSection);
    const activeInExtra = ["server", "content"].includes(state.activeNavSection);
    const activeInSec = !activeInMod && !activeInSup && !activeInExtra;
    subHtml = `<div class="sidebar-hide-collapsed kumo-cat-label">Категория: Сервер</div>
      ${secItems.length ? renderKumoAccordion("srv-sec", "Безопасность", renderSvgIcon("shield", "green", 16), secItems.map((s) => makeLink(s)).join(""), activeInSec, secItems[0].id) : ""}
      ${modItems.length ? renderKumoAccordion("srv-mod", "Модерация", renderSvgIcon("ban", "red", 16), modItems.map((s) => makeLink(s)).join(""), activeInMod, modItems[0].id) : ""}
      ${supItems.length ? renderKumoAccordion("srv-sup", "Поддержка", renderSvgIcon("message", "violet", 16), supItems.map((s) => makeLink(s)).join(""), activeInSup, supItems[0].id) : ""}
      ${extraItems.length ? renderKumoAccordion("srv-extra", "Управление и контент", renderSvgIcon("server", "violet", 16), extraItems.map((s) => makeLink(s)).join(""), activeInExtra, extraItems[0].id) : ""}`;
  } else if (cat === "site" || cat === "settings") {
    const teamItems = [visibleMap.get("staff"), visibleMap.get("auth")].filter(Boolean);
    const settingsGroups = [
      ["set-web", "Веб-панель", "server", ["appearance", "server", "chatfilter", "maintenance", "danger"]],
      ["set-sec", "Безопасность", "shield", ["panel-security", "blacklist"]],
      ["set-discord", "Discord", "bell", ["discord", "preview"]],
    ];
    const settingsLink = (s) => {
      const isActive = state.activeNavSection === "settings" && activeTab === s.tab;
      return `<button type="button" class="nav-item ${isActive ? "active" : ""}" data-nav="${s.id}" ${isActive ? 'aria-current="page"' : ""} data-tooltip="${esc(s.label)}">
          <span class="nav-label">${esc(s.label)}</span>
        </button>`;
    };
    const settingsAccordions = settingsGroups
      .map(([id, label, icon, tabs]) => {
        const items = tabs.map((tab) => settingsItems.find((item) => item.tab === tab)).filter(Boolean);
        if (!items.length) return "";
        const open = state.activeNavSection === "settings" && tabs.includes(activeTab);
        return renderKumoAccordion(id, label, renderSvgIcon(icon, "violet", 16), items.map(settingsLink).join(""), open, items[0].id);
      })
      .join("");
    const activeInSettings = state.activeNavSection === "settings" || !teamItems.length;
    subHtml = `<div class="sidebar-hide-collapsed kumo-cat-label">Категория: Сайт</div>
      ${teamItems.length ? renderKumoAccordion("site-team", "Портал и команда", renderSvgIcon("users", "violet", 16), teamItems.map((s) => makeLink(s)).join(""), !activeInSettings, teamItems[0].id) : ""}
      ${settingsAccordions}`;
  }

  const subpanelFullHtml = `
    ${renderKumoSearchBtn()}
    <button type="button" class="kumo-back-main-btn" data-nav-back data-tooltip="Назад в главное меню">
      ${SIDEBAR_BACK_ARROW}
      <span class="sidebar-hide-collapsed">Назад в главное меню</span>
    </button>
    <div class="kumo-sub-divider"></div>
    ${subHtml}
  `;

  let track = nav.querySelector(".sidebar-views-track");
  if (!track) {
    nav.innerHTML = `<div class="sidebar-views-track"><div class="sidebar-view" data-sidebar-view="root"></div><div class="sidebar-view" data-sidebar-view="subpanel"></div></div>`;
    track = nav.querySelector(".sidebar-views-track");
  }
  const rootPane = track.querySelector('[data-sidebar-view="root"]');
  const subPane = track.querySelector('[data-sidebar-view="subpanel"]');
  const catKey = cat ? (cat === "settings" ? "site" : cat) : "";
  if (rootPane && (force || !rootPane.children.length)) {
    rootPane.innerHTML = rootHtml;
  } else if (rootPane && recentsHtml) {
    const existingRecents = rootPane.querySelector(".sidebar-recents-block");
    if (existingRecents) existingRecents.outerHTML = recentsHtml;
    else rootPane.insertAdjacentHTML("beforeend", recentsHtml);
  }
  if (subPane && (force || track.dataset.renderedCat !== catKey)) {
    subPane.innerHTML = subpanelFullHtml;
    track.dataset.renderedCat = catKey;
  }
  track.classList.toggle("in-settings", Boolean(cat));
  // Пересборка панелей стирает счётчик жалоб — возвращаем последнее известное значение.
  paintReportsBadge();
}

/**
 * Раскрывает группу бокового меню с открытой страницей и сворачивает соседние.
 * Искать надо в группах, а не во всём меню: «Недавние разделы» содержат ту же кнопку вне групп и стоят раньше.
 */
function revealActiveNavGroup(sectionId) {
  const route = sectionId === "settings" ? `settings:${state.activeSettingsTab}` : sectionId;
  const item = document.querySelector(`#sidebar-nav .kumo-collapsible [data-nav="${CSS.escape(route)}"]`);
  const box = item?.closest(".kumo-collapsible");
  if (!box) return;
  const view = box.closest(".sidebar-view");
  state.collapsedSidebarGroups = state.collapsedSidebarGroups || {};
  for (const group of view.querySelectorAll(".kumo-collapsible")) {
    const open = group === box;
    group.setAttribute("data-open", String(open));
    const id = group.querySelector("[data-kumo-accordion]")?.dataset.kumoAccordion;
    if (id) state.collapsedSidebarGroups[id] = !open;
  }
}

/** Верхняя лента разделов (телефон): выбранный раздел должен быть виден, а не оставаться за краем экрана. */
function revealCompactNavItem() {
  const bar = document.querySelector(".compact-section-nav");
  const item = bar?.querySelector(".compact-section-link.active");
  if (!item) return;
  const left = item.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft;
  bar.scrollLeft = left - (bar.clientWidth - item.offsetWidth) / 2;
}

export async function navigateTo(sectionId, recordHistory = true) {
  // «раздел:подраздел»: подразделы живут в боковом меню и открываются как обычные страницы.
  const [base, subsection = null] = String(sectionId).split(":");
  sectionId = base;
  const settingsTab = base === "settings" ? subsection : null;
  if(sectionId === "punishments") sectionId="restrictions";
  if(sectionId === "bans"){state.punishmentWorkspace={...(state.punishmentWorkspace||{}),kind:"ban",stage:"active",page:0,query:"",actor:"",from:"",to:""};sectionId="restrictions";}
  const target = state.SECTIONS.find((s) => s.id === sectionId);
  if(!target)return;
  if (target && !isSectionVisible(target)) return;
  closeAllModals();
  // Панели фильтров живут в <body>: убираем прежние, чтобы не копились дубли полей.
  document.querySelectorAll("dialog.ui-drawer").forEach((drawer) => drawer.remove());
  captureView();
  rememberSubsection(sectionId, subsection);
  if (recordHistory)
    history.pushState(
      {
        section: sectionId,
      },
      "",
      routeHash(sectionId),
    );
  clearPollers();
  state.activeNavSection = sectionId;
  recordRecentSection(sectionId);
  if (sectionId === "settings") {
    state.sidebarCategory = "site";
    state.activeSettingsTab = settingsTab || state.activeSettingsTab || getVisibleSettingsSubitems()[0]?.tab || "server";
  } else if (!(sectionId === "penalty-history" && state.sidebarCategory === "server")) {
    // «История наказаний» есть и в «Сервер → Модерация»: переход оттуда не должен уводить меню в «Журнал».
    state.sidebarCategory = SECTION_TO_KUMO_CAT[sectionId] || null;
  }
  renderSidebarNav();
  revealActiveNavGroup(sectionId);

  // Update active class in sidebar and compact nav
  document
    .querySelectorAll(
      "#sidebar-nav .nav-item:not(.sidebar-recent-row .nav-item),.compact-section-nav [data-compact-nav]",
    )
    .forEach((el) => {
      const navVal = el.dataset.nav || el.dataset.compactNav;
      if (el.closest("[data-nav-branch]")) return; // этим занимается paintSubsections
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
  paintSubsections(sectionId);
  revealCompactNavItem();

  // Update topbar breadcrumbs on the left
  const topbarTitle = document.getElementById("topbar-page-title");
  const crumbCat = document.getElementById("breadcrumb-category");
  const catLabels = { journal: "Журнал", server: "Сервер", site: "Сайт", settings: "Сайт" };
  if (crumbCat) {
    crumbCat.textContent = catLabels[state.sidebarCategory] || "Дашборд";
    // На самом дашборде средняя крошка повторяла бы заголовок.
    const hideCat = sectionId === "dashboard";
    crumbCat.hidden = hideCat;
    if (crumbCat.previousElementSibling?.classList.contains("cf-crumb-sep"))
      crumbCat.previousElementSibling.hidden = hideCat;
  }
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
  const route = routeOf(sectionId);
  // Скелетон нужен только пока показывать нечего; иначе прежний экран остаётся до готовности нового.
  const empty = !area.firstElementChild;
  if (empty) showSkeleton(area, sectionId === "dashboard" ? "cards" : "page");
  const render = async () => {
  // Новая вкладка всегда открывается сверху: иначе остаётся прокрутка прошлой и контент «прыгает».
  area.scrollTop = 0;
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
    case "case-archive": {
      const { renderCaseArchive } = await import("./case-archive.js");
      await renderCaseArchive(area);
      break;
    }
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
      await renderSettingsHome(state.activeSettingsTab);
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
  };
  const loaded = startExperienceBar();
  try {
    // На пустом экране переходить не из чего: view transition лишь отложил бы отрисовку и спрятал скелетон.
    await (empty ? render() : swapContent(render));
  } catch (error) {
    console.error("Не удалось открыть раздел", sectionId, error);
    area.innerHTML = `<div class="reference-error" role="alert">Не удалось открыть раздел: ${esc(error?.message || "ошибка загрузки")}. <button type="button" class="secondary btn-sm" id="section-retry">Повторить</button></div>`;
    area.querySelector("#section-retry")?.addEventListener("click", () => navigateTo(route, false));
  } finally {
    hideSkeleton(area);
    loaded();
  }
  await restoreView(route);
}
export function exposeNavigateTo() {
  window.navigateTo = navigateTo;

  // ==========================================================================
  // 1. ДАШБОРД (НАСТРАИВАЕМЫЙ С ПРЕСЕТАМИ)
  // ==========================================================================
}

// Свёрнутый вид (скрытые подписи, центрирование) включается только после того, как панель доехала: иначе
// пункты прыгают в центр широкой панели, а при разворачивании подписи переносятся по буквам.
let sidebarTimer = 0;
function resizeSidebar(sidebar, collapse) {
  if (!sidebar) return;
  clearTimeout(sidebarTimer);
  sidebar.classList.add("resizing");
  if (collapse) sidebar.classList.add("narrow");
  else sidebar.classList.remove("collapsed", "narrow");
  sidebarTimer = setTimeout(() => {
    if (collapse) sidebar.classList.add("collapsed");
    sidebar.classList.remove("resizing", "narrow");
  }, 270);
}
