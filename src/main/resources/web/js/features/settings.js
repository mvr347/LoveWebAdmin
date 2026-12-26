import {
  renderSettingsSection,
  renderPersonalNotifications,
} from "./settings-sections.js";
import { noticeDialog } from "../core/dialogs.js";
import { state } from "../state.js";
import {
  api,
  closeModal,
  confirmAction,
  esc,
  fmtTime,
  hasPerm,
  isModeratorRole,
  openModal as openDialog,
  renderSvgIcon,
  showToast,
} from "./ui.js";
import { applyUserTheme } from "./notifications.js";
// ==========================================================================
// UNIFIED ADMIN SETTINGS MODAL (REAL SETTINGS & ICONS)
// ==========================================================================

export async function openAdminSettingsModal(
  initialTab = "general",
  embeddedHost = null,
) {
  const personal = ["general", "security", "notifications"].includes(
    initialTab,
  );
  const requestGeneration = state.requestGeneration;
  const token = state.token;
  const isMod = isModeratorRole();
  const roleName = state.me.isOwner
    ? "Управляющий"
    : state.me.role || (isMod ? "Модератор" : "Администратор");
  let userPrefs = {};
  try {
    userPrefs =
      typeof state.me.uiPreferences === "string"
        ? JSON.parse(state.me.uiPreferences)
        : state.me.uiPreferences || {};
  } catch (_) {
    userPrefs = {};
  }
  let serverConfig = {
    webPort: 8080,
    webHost: "0.0.0.0",
    sessionLifetimeMinutes: 60,
    keepLogCount: 5000,
    strictIp: false,
    loginMaxAttempts: 5,
    loginLockoutMinutes: 15,
    minPasswordLength: 12,
    previewEnabled: false,
    commandBlacklist: ["stop", "restart", "op", "deop", "sudo", "pex", "lp"],
  };
  let configError = "";
  const drafts = {};
  try {
    const fetchedConfig = [
      "VIEW_SERVER_SETTINGS",
      "MANAGE_PANEL_SETTINGS",
      "MANAGE_INTEGRATIONS",
      "MANAGE_SECURITY_SETTINGS",
      "MANAGE_PREVIEW",
      "MANAGE_MAINTENANCE",
    ].some(hasPerm)
      ? await api("GET", "/api/server/config")
      : {};
    if (fetchedConfig && typeof fetchedConfig === "object") {
      serverConfig = {
        ...serverConfig,
        ...fetchedConfig,
      };
    }
  } catch (error) {
    configError = error.message;
  }
  if (requestGeneration !== state.requestGeneration || token !== state.token)
    return;
  let currentTab = initialTab || "general";
  const tabs = [
    {
      id: "general",
      label: "Мои настройки",
      icon: renderSvgIcon("gear", "violet", 16),
    },
    {
      id: "server",
      label: "Сайт и сессии",
      icon: renderSvgIcon("server", "violet", 16),
    },
    {
      id: "security",
      label: "Пароль и вход",
      icon: renderSvgIcon("shield", "green", 16),
    },
    {
      id: "panel-security",
      label: "Правила входа",
      icon: renderSvgIcon("shield", "green", 16),
    },
    {
      id: "blacklist",
      label: "Команды веб-консоли",
      icon: renderSvgIcon("ban", "red", 16),
    },
    {
      id: "discord",
      label: "Бот и обращения",
      icon: renderSvgIcon("bell", "violet", 16),
    },
    {
      id: "preview",
      label: "Центр проверок",
      icon: renderSvgIcon("server", "violet", 16),
    },
    {
      id: "notifications",
      label: "Мои уведомления",
      icon: renderSvgIcon("bell", "violet", 16),
    },
    {
      id: "maintenance",
      label: "Обслуживание панели",
      icon: renderSvgIcon("wrench", "gray", 16),
    },
    {
      id: "danger",
      label: "Служебные действия",
      icon: renderSvgIcon("alert", "red", 16),
    },
  ].filter(
    (tab) =>
      ({
        server: hasPerm("MANAGE_PANEL_SETTINGS"),
        discord: hasPerm("MANAGE_INTEGRATIONS"),
        preview: hasPerm("MANAGE_PREVIEW"),
        "panel-security": hasPerm("MANAGE_SECURITY_SETTINGS"),
        blacklist: hasPerm("MANAGE_SECURITY_SETTINGS"),
        maintenance: hasPerm("MANAGE_MAINTENANCE"),
        danger: state.me.isOwner,
      })[tab.id] ?? true,
  );
  const personalIds = ["general", "security", "notifications"];
  tabs.splice(
    0,
    tabs.length,
    ...tabs.filter((t) => personal === personalIds.includes(t.id)),
  );
  if (!tabs.some((tab) => tab.id === currentTab)) currentTab = tabs[0]?.id;
  if (!tabs.length) {
    if (embeddedHost)
      embeddedHost.innerHTML = "<p>Нет доступа к настройкам панели.</p>";
    return;
  }
  const groups = [
    ["Личный аккаунт", ["general", "security", "notifications"]],
    [
      "Веб-панель",
      ["server", "panel-security", "blacklist", "maintenance", "danger"],
    ],
    ["Discord и тестирование", ["discord", "preview"]],
  ];
  // Меню разделов настроек живёт только в боковой панели: на странице второго списка нет.
  const sidebarDriven = Boolean(embeddedHost && !personal);
  const layoutHtml = `
                <div class="settings-modal-layout ${embeddedHost ? "settings-page-layout" : ""} ${sidebarDriven ? "sidebar-driven" : ""} ${personal ? "personal-settings-layout" : ""}" style="${embeddedHost ? "" : "flex:1; min-height:480px; "}display:flex; width:100%;">
                    ${sidebarDriven ? "" : `                    <!-- Left Navigation Sidebar -->
                    <aside class="settings-nav-sidebar">
                        ${groups
                          .map(([label, ids]) => {
                            const visible = ids
                              .map((id) => tabs.find((t) => t.id === id))
                              .filter(Boolean);
                            if (!visible.length) return "";
                            return `<div class="settings-nav-group"><div class="nav-section-title">${esc(label)}</div>${visible.map((t) => `<button type="button" class="settings-tab-btn ${t.id === currentTab ? "active" : ""}" data-tab="${t.id}"><span>${t.icon}</span><span>${esc(t.label)}</span></button>`).join("")}</div>`;
                          })
                          .join("")}
                    </aside>

`}

                    <!-- Right Tab Pane -->
                    <section class="settings-content-area settings-tab-pane active" id="settings-tab-content">
                        <div style="color:var(--text-muted);font-size:13px;">Загрузка настроек…</div>
                    </section>
                </div>`;
  const mountSettings = (mountedRoot) => {
    if (embeddedHost) {
      if (!embeddedHost.isConnected) return;
      const activeTabObj = tabs.find((t) => t.id === currentTab);
      const pageTitle = personal
        ? "Мои настройки"
        : sidebarDriven && activeTabObj
          ? activeTabObj.label
          : "Настройки веб-панели";
      embeddedHost.innerHTML = `<section class="modal settings-workspace settings-page-wrap">
        <div class="view-header">
          <div class="view-title-block">
            <h2>${esc(pageTitle)}</h2>
            ${personal ? "<p>Профиль, безопасность аккаунта и личные уведомления</p>" : ""}
          </div>
        </div>
        ${layoutHtml}
      </section>`;
      mountedRoot(embeddedHost);
      return;
    }
    openDialog(
      `
            <div class="modal-header">
                <h3>${personal ? "Мои настройки" : "Настройки веб-панели"}</h3>
                <button type="button" class="close-btn" data-modal-close="true">${renderSvgIcon("close", "gray", 16)}</button>
            </div>
            <div class="modal-body" style="padding:0; max-height:82vh; overflow:hidden; display:flex; flex-direction:column;">
                ${layoutHtml}
            </div>
        `,
      mountedRoot,
      "modal-settings",
    );
  };
  mountSettings(
    (mountedRoot) => {
      const contentPane = mountedRoot.querySelector("#settings-tab-content");
      const owner = contentPane.closest(".modal-overlay");
      const switchSettingsTab = async (tabId) => {
        if (!contentPane.isConnected) return;
        currentTab = tabId;
        mountedRoot.querySelectorAll(".settings-tab-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.tab === tabId);
        });
        if (!contentPane) return;
        contentPane.classList.add("active");
        (contentPane.closest(".modal, .settings-workspace") || mountedRoot)
          .querySelector(`.settings-tab-btn[data-tab="${tabId}"]`)
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
        contentPane.style.cssText = embeddedHost && !personal
          ? "display:block;flex:1;min-width:0;padding:0;color:var(--text-heading);background:transparent;"
          : "display:block!important;visibility:visible!important;opacity:1!important;flex:1;min-width:0;min-height:360px;padding:20px 24px;overflow-y:auto;color:var(--text-heading);background:var(--card-bg);";
        try {
          if (tabId === "general") {
            // TAB 1: ОБЩИЕ
            const isLight = document.body.classList.contains("theme-light");
            const toggle = (id, title, hint, checked) =>
              `<label class="setting-row"><span><b>${title}</b><small>${hint}</small></span><input type="checkbox" class="setting-switch" id="${id}" ${checked ? "checked" : ""}></label>`;
            contentPane.innerHTML = `
                        <header class="settings-head"><h4>Профиль сотрудника</h4><p>Изменения сохраняются сразу.</p></header>
                        <section class="settings-card">
                            <div class="setting-row">
                                <span class="setting-person"><span class="sidebar-user-avatar">${esc((state.me.username || "A").substring(0, 2).toUpperCase())}</span><span><b>${esc(state.me.username)} <span class="badge purple">${esc(roleName)}</span></b><small>Защита входа: ${state.me.totpEnabled ? "включена (TOTP)" : "отключена"} · IP последнего входа: ${esc(state.me.last2faIp || "—")}</small></span></span>
                            </div>
                            <label class="setting-row"><span><b>Игровой ник Minecraft</b><small>Подставляется в игровые формы. Права панели задаются отдельно.</small></span><input type="text" id="gen-mc-nick" value="${esc(userPrefs.minecraftNick || state.me.username || "")}" placeholder="Ник в игре"></label>
                            <div class="setting-row"><span><b>Тема оформления</b><small>Цветовая схема панели.</small></span><div class="setting-segment" role="group" aria-label="Тема оформления"><button type="button" class="${!isLight ? "active" : ""}" aria-pressed="${!isLight}" id="btn-theme-dark">${renderSvgIcon("moon", "violet", 16)} Тёмная</button><button type="button" class="${isLight ? "active" : ""}" aria-pressed="${isLight}" id="btn-theme-light">${renderSvgIcon("sun", "yellow", 16)} Светлая</button></div></div>
                            <div class="setting-row"><span><b>Плитки дашборда</b><small>Какие плитки показывать на главной.</small></span><button type="button" class="tool-button" onclick="window.openDashboardCustomizerModal()">${renderSvgIcon("gear", "gray", 14)} Настроить плитки</button></div>
                        </section>
                        <section class="settings-card personal-workspace-options">
                            <h5>Рабочее пространство</h5>
                            <label class="setting-row"><span><b>Начальная страница</b><small>Открывается после входа.</small></span><select id="personal-start-page">${state.SECTIONS.filter(
                              (t) => !t.perm || hasPerm(t.perm),
                            )
                              .map(
                                (t) =>
                                  `<option value="${esc(t.id)}" ${userPrefs.startPage === t.id ? "selected" : ""}>${esc(t.label)}</option>`,
                              )
                              .join("")}</select></label>
                            ${toggle("personal-compact", "Компактные строки", "Больше записей в списках.", userPrefs.compactRows)}
                            ${toggle("personal-remember-filters", "Запоминать фильтры", "Выбранные фильтры остаются в этом браузере.", userPrefs.rememberFilters !== false)}
                            ${toggle("personal-reduced-motion", "Меньше анимаций", "Убирает плавные переходы.", userPrefs.reduceMotion)}
                        </section>
                    `;
            document
              .getElementById("btn-theme-dark")
              ?.addEventListener("click", async () => {
                applyUserTheme("dark");
                userPrefs.theme = "dark";
                try {
                  await api("PUT", "/api/me/preferences", {
                    uiPreferences: userPrefs,
                  });
                } catch (_) {}
                switchSettingsTab("general");
              });
            document
              .getElementById("btn-theme-light")
              ?.addEventListener("click", async () => {
                applyUserTheme("light");
                userPrefs.theme = "light";
                try {
                  await api("PUT", "/api/me/preferences", {
                    uiPreferences: userPrefs,
                  });
                } catch (_) {}
                switchSettingsTab("general");
              });
            const saveProfile = async () => {
              userPrefs.minecraftNick = contentPane.querySelector("#gen-mc-nick").value.trim();
              userPrefs.startPage = contentPane.querySelector("#personal-start-page").value;
              userPrefs.compactRows = contentPane.querySelector("#personal-compact").checked;
              userPrefs.reduceMotion = contentPane.querySelector("#personal-reduced-motion").checked;
              userPrefs.rememberFilters = contentPane.querySelector("#personal-remember-filters").checked;
              document.body.classList.toggle("compact-rows", userPrefs.compactRows);
              document.body.classList.toggle("reduce-motion", userPrefs.reduceMotion);
              try {
                await api("PUT", "/api/me/preferences", { uiPreferences: userPrefs });
                state.me.uiPreferences = JSON.stringify(userPrefs);
                showToast("Сохранено", "Настройки профиля обновлены", "success");
              } catch (e) {
                showToast("Не сохранено", e.message, "error");
              }
            };
            for (const id of ["gen-mc-nick", "personal-start-page", "personal-compact", "personal-remember-filters", "personal-reduced-motion"])
              contentPane.querySelector("#" + id)?.addEventListener("change", saveProfile);
          } else if (
            [
              "server",
              "discord",
              "preview",
              "panel-security",
              "maintenance",
              "blacklist",
            ].includes(tabId)
          ) {
            renderSettingsSection(contentPane, tabId, {
              api,
              config: serverConfig,
              hasPerm,
              onSaved: (response) => {
                serverConfig = { ...serverConfig, ...response };
              },
              drafts,
              unavailable: configError,
            });
          } else if (tabId === "notifications") {
            renderPersonalNotifications(contentPane, {
              api,
              me: state.me,
              preferences: userPrefs,
              onSaved: (next) => {
                userPrefs = next;
                state.me.uiPreferences = JSON.stringify(next);
              },
            });
          } else if (tabId === "security") {
            // TAB 3: БЕЗОПАСНОСТЬ (СИСТЕМА + СМЕНА ПАРОЛЯ + 2FA)
            contentPane.innerHTML = `
                        <header class="settings-head"><h4>Пароль и вход</h4><p>Только ваша учётная запись. Общие требования к паролям — в разделе «Правила входа».</p></header>
                        <section class="settings-card">
                            <div class="setting-row"><span><b>Сессии на других устройствах</b><small>Выйти на всех остальных телефонах и компьютерах.</small></span><button type="button" class="danger" id="btn-sec-terminate-other">Завершить другие сессии</button></div>
                            ${state.me.totpEnabled ? '<div class="setting-row"><span><b>Резервные коды 2FA</b><small>Старые коды перестанут действовать.</small></span><button type="button" class="tool-button" id="btn-sec-regen-codes">Создать новые коды</button></div>' : ""}
                        </section>

                        <!-- Trusted 2FA IPs Card -->
                        <div id="sec-trusted-ips-card" style="background:var(--card-inner-bg); padding:16px; border-radius:var(--radius-sm); border:1px solid var(--border); margin-bottom:16px;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
                                <div>
                                    <b style="color:var(--text-heading); font-size:13.5px;">Доверенные IP-адреса (вход без 2FA)</b>
                                    <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">С этих IP достаточно пароля; добавление нового IP подтверждается кодом 2FA.</div>
                                </div>
                                <span id="trusted-ips-current-badge" class="badge gray">IP: ${esc(state.me.currentIp || state.me.last2faIp || "—")}</span>
                            </div>
                            <div id="trusted-ips-current-action" style="margin-bottom:10px;"></div>
                            <form id="trusted-ip-add-form" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:12px;">
                                <input type="text" id="trusted-ip-input" placeholder="IPv4 или IPv6 (например 203.0.113.5)" autocorrect="off" autocapitalize="none" spellcheck="false" style="flex:2 1 180px; min-width:0;">
                                <input type="text" id="trusted-ip-label" placeholder="Метка (Дом, Телефон…)" maxlength="60" style="flex:1 1 130px; min-width:0;">
                                <button type="submit" class="primary btn-sm" style="flex-shrink:0;">Добавить IP</button>
                            </form>
                            <div id="trusted-ips-list" style="font-size:12px; color:var(--text-muted);">Загрузка списка…</div>
                        </div>

                        <!-- Password Change -->
                        <div style="background:var(--card-inner-bg); padding:16px; border-radius:var(--radius-sm); border:1px solid var(--border);">
                            <div style="font-weight:700; color:var(--text-heading); margin-bottom:4px; font-size:13.5px;">Смена пароля учётной записи</div>
                            <div style="font-size:11.5px; color:var(--yellow); margin-bottom:12px;">
                                Внимание: ввод неверного старого пароля приведёт к аннулированию сессии!
                            </div>

                            <div class="form-group">
                                <label>1. Текущий пароль *</label>
                                <input type="password" id="sec-old-pass" placeholder="••••••••" autocomplete="current-password">
                            </div>
                            <div class="form-group">
                                <label>2. Новый надёжный пароль (минимум ${serverConfig.minPasswordLength || 12} символов) *</label>
                                <input type="password" id="sec-new-pass" placeholder="Новый пароль" autocomplete="new-password">
                            </div>
                            <div class="form-group">
                                <label>3. Подтвердите новый пароль *</label>
                                <input type="password" id="sec-confirm-pass" placeholder="Повторите новый пароль" autocomplete="new-password">
                            </div>
                            ${
                              state.me.totpEnabled
                                ? `
                            <div class="form-group">
                                <label>4. 6-значный код 2FA подтверждения *</label>
                                <input type="text" id="sec-totp-code" placeholder="123456" maxlength="8" style="letter-spacing:0.2em; font-family:'JetBrains Mono';">
                            </div>
                            `
                                : ""
                            }

                            <div id="sec-pass-err" class="error" style="display:none; margin-bottom:10px;"></div>
                            <button type="button" class="primary" id="btn-submit-change-pass" style="width:100%; display:flex; align-items:center; justify-content:center; gap:6px;">
                                ${renderSvgIcon("key", "white", 14)} Изменить пароль
                            </button>
                        </div>
                    `;
            const loadTrustedIps = async () => {
              const listEl = document.getElementById("trusted-ips-list");
              const curActionEl = document.getElementById("trusted-ips-current-action");
              const badgeEl = document.getElementById("trusted-ips-current-badge");
              if (!listEl?.isConnected) return;
              try {
                const data = await api("GET", "/api/me/trusted-ips");
                if (!listEl.isConnected) return;
                const currentIp = data.currentIp || "";
                const items = Array.isArray(data.items) ? data.items : [];
                if (badgeEl && currentIp) badgeEl.textContent = "Ваш IP: " + currentIp;
                const alreadyTrusted = currentIp && items.some((x) => x.ip === currentIp);
                if (curActionEl) {
                  curActionEl.innerHTML = currentIp && !alreadyTrusted
                    ? `<button type="button" class="secondary btn-sm" id="btn-trust-current-ip">Добавить текущий IP (${esc(currentIp)})</button>`
                    : "";
                  curActionEl.querySelector("#btn-trust-current-ip")?.addEventListener("click", async () => {
                    try {
                      await api("POST", "/api/me/trusted-ips", { ip: currentIp, label: "Текущее устройство" });
                      showToast("IP добавлен", currentIp, "success");
                      await loadTrustedIps();
                    } catch (e) {
                      showToast("Ошибка", e.message, "error");
                    }
                  });
                }
                listEl.innerHTML = items.length
                  ? items
                      .map(
                        (item) => `
                          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 0; border-top:1px solid var(--border); flex-wrap:wrap;">
                            <div style="min-width:0;">
                              <span class="font-mono" style="color:var(--text-heading); font-weight:700;">${esc(item.ip)}</span>
                              ${item.label ? `<span class="badge purple" style="margin-left:6px;">${esc(item.label)}</span>` : ""}
                              ${item.ip === currentIp ? `<span class="badge green" style="margin-left:6px;">Текущий</span>` : ""}
                              <div style="font-size:11px; color:var(--text-dim); margin-top:2px;">Последний вход: ${fmtTime(item.lastUsedAt)}</div>
                            </div>
                            <button type="button" class="danger btn-sm" data-remove-trusted-ip="${Number(item.id)}">Убрать</button>
                          </div>`,
                      )
                      .join("")
                  : '<div style="padding:6px 0; color:var(--text-dim);">Доверенных IP пока нет. Они добавляются автоматически при входе с 2FA или вручную выше.</div>';
                listEl.querySelectorAll("[data-remove-trusted-ip]").forEach((btn) => {
                  btn.addEventListener("click", async () => {
                    try {
                      await api("DELETE", `/api/me/trusted-ips/${Number(btn.dataset.removeTrustedIp)}`);
                      showToast("Удалено", "IP удалён из доверенных", "info");
                      await loadTrustedIps();
                    } catch (e) {
                      showToast("Ошибка", e.message, "error");
                    }
                  });
                });
              } catch (e) {
                if (listEl?.isConnected) {
                  listEl.innerHTML = `<span class="error" style="display:block;">${esc(e.message)}</span>`;
                }
              }
            };
            loadTrustedIps();
            document.getElementById("trusted-ip-add-form")?.addEventListener("submit", async (e) => {
              e.preventDefault();
              const ipEl = document.getElementById("trusted-ip-input");
              const labelEl = document.getElementById("trusted-ip-label");
              const ip = (ipEl?.value || "").trim();
              const label = (labelEl?.value || "").trim();
              if (!ip) {
                showToast("Ошибка", "Укажите IP-адрес", "error");
                return;
              }
              try {
                await api("POST", "/api/me/trusted-ips", { ip, label });
                if (ipEl) ipEl.value = "";
                if (labelEl) labelEl.value = "";
                showToast("IP добавлен", ip, "success");
                await loadTrustedIps();
              } catch (ex) {
                showToast("Ошибка", ex.message, "error");
              }
            });
            document
              .getElementById("btn-sec-terminate-other")
              ?.addEventListener("click", () => {
                confirmAction(
                  "Завершение сессий",
                  "Завершить все активные сессии на всех других устройствах?",
                  async () => {
                    try {
                      await api("POST", "/api/me/sessions/other/terminate");
                      showToast(
                        "Готово",
                        "Все остальные сессии успешно завершены",
                        "info",
                      );
                    } catch (e) {
                      showToast("Ошибка", e.message, "error");
                    }
                  },
                  "Завершить",
                );
              });
            document
              .getElementById("btn-sec-regen-codes")
              ?.addEventListener("click", async () => {
                confirmAction(
                  "Регенерация кодов 2FA",
                  "Старые резервные коды станут недействительными. Будут сгенерированы 8 новых кодов.",
                  async () => {
                    try {
                      const res = await api(
                        "POST",
                        "/api/me/backup-codes/regenerate",
                      );
                      const codes = res.backupCodes || [];
                      await noticeDialog(
                        "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
                        "Новые резервные коды 2FA:\n\n" + codes.join("\n"),
                      );
                    } catch (e) {
                      showToast("Ошибка", e.message, "error");
                    }
                  },
                );
              });
            document
              .getElementById("btn-submit-change-pass")
              ?.addEventListener("click", async () => {
                const oldPassword =
                  document.getElementById("sec-old-pass").value;
                const newPassword =
                  document.getElementById("sec-new-pass").value;
                const confirmPass =
                  document.getElementById("sec-confirm-pass").value;
                const totpCode = document
                  .getElementById("sec-totp-code")
                  ?.value.trim();
                const err = document.getElementById("sec-pass-err");
                err.style.display = "none";
                const minRequired = serverConfig.minPasswordLength || 12;
                if (!oldPassword || !newPassword || !confirmPass) {
                  err.textContent = "Заполните все обязательные поля";
                  err.style.display = "block";
                  return;
                }
                if (newPassword.length < minRequired) {
                  err.textContent = `Новый пароль должен содержать минимум ${minRequired} символов`;
                  err.style.display = "block";
                  return;
                }
                if (newPassword !== confirmPass) {
                  err.textContent = "Новый пароль и подтверждение не совпадают";
                  err.style.display = "block";
                  return;
                }
                try {
                  await api("POST", "/api/me/password", {
                    oldPassword,
                    newPassword,
                    confirmPassword: confirmPass,
                    totpCode,
                  });
                  showToast(
                    "Пароль обновлен",
                    "Ваш пароль успешно изменен",
                    "success",
                  );
                  closeModal(owner);
                } catch (e) {
                  err.textContent = e.message;
                  err.style.display = "block";
                }
              });
          } else if (tabId === "danger") {
            // TAB 7: ОПАСНЫЕ ЗОНЫ
            contentPane.innerHTML = `
                        <p class="settings-help settings-lead">Действия для всей панели. Доступны только управляющему.</p>
                        <section class="settings-card">
                            <div class="setting-row"><span><b>Принудительный выход всех сотрудников</b><small>Завершает все сессии, кроме вашей текущей.</small></span><button type="button" class="danger" id="btn-danger-term-all">Завершить все сессии</button></div>
                            <div class="setting-row"><span><b>Перезагрузка настроек плагина</b><small>Выполняет /lovewebadmin reload без перезапуска сервера.</small></span><button type="button" class="tool-button" id="btn-danger-reload-plugin">${renderSvgIcon("refresh", "gray", 14)} Перезагрузить</button></div>
                        </section>
                    `;
            document
              .getElementById("btn-danger-term-all")
              ?.addEventListener("click", () => {
                confirmAction(
                  "Сброс всех сессий",
                  "Вы действительно хотите принудительно разлогинить всех сотрудников на всех устройствах?",
                  async () => {
                    try {
                      await api("POST", "/api/admins/terminate-all");
                      showToast(
                        "Готово",
                        "Все сессии персонала успешно завершены",
                        "info",
                      );
                    } catch (e) {
                      showToast("Ошибка", e.message, "error");
                    }
                  },
                  "Завершить все",
                );
              });
            document
              .getElementById("btn-danger-reload-plugin")
              ?.addEventListener("click", async () => {
                try {
                  await api("POST", "/api/command", {
                    command: "lovewebadmin reload",
                  });
                  showToast(
                    "Перезагрузка",
                    "Конфигурация плагина перезагружена",
                    "success",
                  );
                } catch (e) {
                  showToast("Ошибка", e.message, "error");
                }
              });
          }
        } catch (e) {
          console.error("settings tab error", e);
          contentPane.innerHTML = `<div class="error" style="display:block;padding:16px;">Не удалось загрузить вкладку: ${esc(e.message || String(e))}</div>`;
        }
      };

      // Sidebar tab click handler
      mountedRoot.querySelectorAll(".settings-tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tid = btn.dataset.tab;
          if (tid) switchSettingsTab(tid);
        });
      });
      switchSettingsTab(currentTab);
    },
    "modal-settings",
  );
}

// Backwards-compatible alias for user profile trigger
