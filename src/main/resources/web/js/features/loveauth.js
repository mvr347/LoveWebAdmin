import { noticeDialog } from "../core/dialogs.js";
import { state } from "../state.js";
import {
  api,
  closeModal,
  confirmAction,
  esc,
  fmtTime,
  openModal,
  parseDeviceString,
  playerAvatarUrl,
  renderSvgIcon,
  showToast,
} from "./ui.js";
// ==========================================================================
// 6. АУТЕНТИФИКАЦИЯ (СЕССИИ, ИСТОРИЯ ВХОДОВ, LOVEAUTH)
// ==========================================================================

export async function renderAuthView(mode = "web") {
  const area = document.getElementById("content-area");
  let currentAuthTab = mode === "game" ? "loveauth" : "web";
  let inspectedPlayer = null;
  area.innerHTML = `
            <div class="view-header">
                <div class="view-title-block">
                    <h2>Аутентификация и безопасность</h2>
                    <p></p>
                </div>
                <div class="view-actions" id="auth-header-actions">
                    <!-- Dynamic actions per subtab -->
                </div>
            </div>

            <!-- Subtabs Navigation -->
            <div class="sub-tabs-bar" id="auth-subtabs">
                <button type="button" class="sub-tab-btn active" data-subtab="web" style="display:inline-flex; align-items:center; gap:6px;">
                    ${renderSvgIcon("server", "violet", 15)} Веб-панель (сессии стаффа)
                </button>
                <button type="button" class="sub-tab-btn" data-subtab="loveauth" style="display:inline-flex; align-items:center; gap:6px;">
                    ${renderSvgIcon("users", "violet", 15)} Игровой сервер (авторизация)
                </button>
            </div>

            <!-- Tab Content Container -->
            <div id="auth-tab-content">
                <!-- Rendered dynamically -->
            </div>
        `;

  area.querySelector("#auth-subtabs").hidden = true;
  area.querySelector("h2").textContent =
    mode === "game" ? "Безопасность аккаунтов" : "Авторизация панели";
  area.querySelector(".view-title-block p").textContent =
    mode === "game" ? "Сессии, пароли и защита игровых аккаунтов" : "Активные сессии сотрудников и история входов";
  // Switcher Logic
  const renderCurrentSubTab = async () => {
    const container = document.getElementById("auth-tab-content");
    const actions = document.getElementById("auth-header-actions");
    if (!container) return;
    document.querySelectorAll("#auth-subtabs .sub-tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.subtab === currentAuthTab);
    });
    if (currentAuthTab === "web") {
      if (actions) {
        actions.innerHTML = `
                        <button type="button" class="danger" id="btn-terminate-all-other">Завершить все чужие сессии</button>
                    `;
        document
          .getElementById("btn-terminate-all-other")
          ?.addEventListener("click", () => {
            confirmAction(
              "Завершение сессий",
              "Завершить все активные сессии на всех других устройствах?",
              async () => {
                await api("POST", "/api/me/sessions/other/terminate");
                showToast(
                  "Готово",
                  "Все остальные сессии были завершены",
                  "info",
                );
                refreshWebAuthData();
              },
              "Завершить все",
            );
          });
      }
      container.innerHTML = `
                    <!-- Active Sessions Card -->
                    <div style="background:var(--card-bg); border:1px solid var(--border); border-radius:var(--radius-md); padding:18px; margin-bottom:20px;">
                        <h3 style="font-size:15px; margin-bottom:12px; color:var(--text-heading);">Активные сессии веб-панели</h3>
                        <div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Сотрудник</th>
                                        <th>Роль</th>
                                        <th>IP адрес</th>
                                        <th>Устройство / браузер</th>
                                        <th>Активность</th>
                                        <th style="text-align:right;">Действие</th>
                                    </tr>
                                </thead>
                                <tbody id="sessions-table-body">
                                    <tr><td colspan="6" style="text-align:center; padding:16px; color:var(--text-dim);">Загрузка сессий...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Login History Card -->
                    <div style="background:var(--card-bg); border:1px solid var(--border); border-radius:var(--radius-md); padding:18px;">
                        <h3 style="font-size:15px; margin-bottom:12px; color:var(--text-heading);">История входов и безопасность панели</h3>
                        <div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Время</th>
                                        <th>Пользователь</th>
                                        <th>Событие авторизации</th>
                                    </tr>
                                </thead>
                                <tbody id="login-history-body">
                                    <tr><td colspan="3" style="text-align:center; padding:16px; color:var(--text-dim);">Загрузка истории...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                `;
      await refreshWebAuthData();
    } else {
      // LoveAuth Subtab
      if (actions) {
        actions.innerHTML = "";
      }
      await renderLoveAuthSubTab();
    }
  };
  const refreshWebAuthData = async () => {
    const sBody = document.getElementById("sessions-table-body");
    const hBody = document.getElementById("login-history-body");
    try {
      const sessions = await api("GET", "/api/auth/sessions/all").catch(
        () => [],
      );
      if (sBody) {
        if (!sessions.length) {
          sBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:16px; color:var(--text-dim);">Активных сессий не найдено</td></tr>`;
        } else {
          sBody.innerHTML = sessions
            .map(
              (s) => `
                            <tr>
                                <td><b style="color:var(--text-heading);">${esc(s.username)}</b></td>
                                <td><span class="badge purple">${esc(s.role)}</span></td>
                                <td class="font-mono" style="font-size:12px;">${esc(s.ip)}</td>
                                <td style="color:var(--text-secondary);">${esc(parseDeviceString(s.userAgent))}</td>
                                <td class="font-mono" style="font-size:12px; color:var(--text-muted);">${fmtTime(s.lastUsedAt || s.createdAt)}</td>
                                <td style="text-align:right;">
                                    <button type="button" class="danger btn-sm" onclick="window.terminateStaffSession('${esc(s.token)}')">Завершить</button>
                                </td>
                            </tr>
                        `,
            )
            .join("");
        }
      }
      const history = await api("GET", "/api/auth/login-history").catch(
        () => [],
      );
      if (hBody) {
        if (!history.length) {
          hBody.innerHTML = `<tr><td colspan="3" style="text-align:center; padding:16px; color:var(--text-dim);">Истории входов пока нет</td></tr>`;
        } else {
          hBody.innerHTML = history
            .slice(0, 15)
            .map(
              (h) => `
                            <tr>
                                <td class="font-mono" style="font-size:12px; color:var(--text-muted);">${fmtTime(h.timestamp)}</td>
                                <td><b>${esc(h.username)}</b></td>
                                <td style="color:var(--text);">${esc(h.action)}</td>
                            </tr>
                        `,
            )
            .join("");
        }
      }
    } catch (e) {}
  };
  const renderLoveAuthSubTab = async () => {
    const container = document.getElementById("auth-tab-content");
    if (!container) return;
    let isAvailable = false;
    try {
      const statusRes = await api("GET", "/api/loveauth/status").catch(() => ({
        available: false,
      }));
      isAvailable = !!statusRes.available;
    } catch (e) {
      isAvailable = false;
    }
    let onlineList = [];
    try {
      const s = await api("GET", "/api/stats").catch(() => ({
        players: [],
      }));
      onlineList = s.players || [];
    } catch (e) {}
    container.innerHTML = `
                <!-- Auth Status Banner -->
                ${!isAvailable ? '<p class="error" role="status">Данные игровых аккаунтов сейчас недоступны. Попробуйте позже или проверьте подключение в настройках интеграций.</p>' : ""}

                <!-- Account Search & Online Quick-Chips -->
                <div class="loveauth-card" style="margin-bottom:20px;">
                    <h3 style="font-size:14px; margin-bottom:10px; color:var(--text-main);">Аккаунт игрока</h3>
                    <div style="display:flex; gap:10px; margin-bottom:14px;">
                        <input type="text" id="loveauth-search-input" placeholder="Начните вводить ник игрока…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="account-suggestions" style="flex:1;">
                    </div>

                    <div style="display:flex; align-items:center; gap:8px; font-size:12px; color:var(--text-dim); flex-wrap:wrap;">
                        <span>Игроки онлайн прямо сейчас:</span>
                        <div id="loveauth-online-chips" style="display:inline-flex; gap:6px; flex-wrap:wrap;">
                            ${
                              onlineList.length
                                ? onlineList
                                    .slice(0, 12)
                                    .map(
                                      (p) => `
                                <button type="button" class="secondary btn-sm" onclick="window.inspectLoveAuthPlayer('${esc(p.name)}')">
                                    ${esc(p.name)}
                                </button>
                            `,
                                    )
                                    .join("")
                                : '<span style="color:var(--text-dim); font-size:11.5px;">(сервер пуст)</span>'
                            }
                        </div>
                    </div>
                </div>

                <!-- Inspected Player Details -->
                <div id="loveauth-player-result">
                    <div style="background:var(--card-bg); border:1px dashed var(--border); border-radius:var(--radius-md); padding:40px 20px; text-align:center; color:var(--text-dim);">
                        <div style="margin-bottom:8px; display:inline-flex; align-items:center;">${renderSvgIcon("search", "violet", 28)}</div>
                        <div>Начните вводить ник и выберите игрока из списка или нажмите на игрока онлайн выше, чтобы загрузить данные авторизации</div>
                    </div>
                </div>
            `;
    const searchInput = document.getElementById("loveauth-search-input");
    const suggestions = document.createElement("div");
    suggestions.id = "account-suggestions";
    suggestions.className = "account-suggestions";
    suggestions.role = "listbox";
    suggestions.hidden = true;
    searchInput?.parentElement.after(suggestions);
    let searchVersion = 0,
      timer = null,
      selected = -1;
    const dismiss = () => {
      searchVersion++;
      clearTimeout(timer);
      suggestions.hidden = true;
      searchInput?.setAttribute("aria-expanded", "false");
    };
    searchInput?.addEventListener("input", () => {
      const version = ++searchVersion;
      clearTimeout(timer);
      const q = searchInput.value.trim();
      suggestions.hidden = true;
      selected = -1;
      if (!q) return;
      timer = setTimeout(async () => {
        if (version !== searchVersion || !searchInput.isConnected) return;
        try {
          const entries = await api(
            "GET",
            `/api/players/search?q=${encodeURIComponent(q)}&limit=8`,
          );
          if (version !== searchVersion || !searchInput.isConnected) return;
          suggestions.replaceChildren();
          const seen = new Set();
          const unique = entries.filter((entry) => {
            const key = String(entry.name).toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          for (const entry of unique) {
            const option = document.createElement("button");
            option.type = "button";
            option.role = "option";
            option.textContent = entry.name;
            option.onclick = () => {
              searchInput.value = entry.name;
              dismiss();
              window.inspectLoveAuthPlayer(entry.name);
            };
            suggestions.append(option);
          }
          suggestions.hidden = !unique.length;
          searchInput.setAttribute("aria-expanded", String(!!unique.length));
        } catch {
          if (version === searchVersion) dismiss();
        }
      }, 220);
    });
    searchInput?.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        dismiss();
        return;
      }
      const options = [...suggestions.querySelectorAll("button")];
      if (
        !suggestions.hidden &&
        options.length &&
        ["ArrowDown", "ArrowUp", "Enter"].includes(event.key)
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.key === "Enter") {
          if (selected >= 0) options[selected].click();
          return;
        }
        selected =
          (selected + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
          options.length;
        options.forEach((option, i) =>
          option.setAttribute("aria-selected", String(i === selected)),
        );
        searchInput.setAttribute(
          "aria-activedescendant",
          (options[selected].id ||= "account-option-" + selected),
        );
      }
    });
    searchInput?.addEventListener("blur", () =>
      setTimeout(() => {
        if (!suggestions.contains(document.activeElement)) dismiss();
      }, 100),
    );
    const doSearch = () => {
      const name = searchInput?.value.trim();
      if (name) window.inspectLoveAuthPlayer(name);
    };
    searchInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        if (e.isComposing || e.keyCode === 229) return;
        doSearch();
      }
    });
    if (inspectedPlayer) {
      window.inspectLoveAuthPlayer(inspectedPlayer);
    }
  };
  window.inspectLoveAuthPlayer = async (name) => {
    inspectedPlayer = name;
    const resBox = document.getElementById("loveauth-player-result");
    const searchInput = document.getElementById("loveauth-search-input");
    if (searchInput) searchInput.value = name;
    if (!resBox) return;
    resBox.innerHTML = `
                <div style="background:var(--card-bg); border:1px solid var(--border); border-radius:var(--radius-md); padding:30px; text-align:center; color:var(--text-muted);">
                    Загружаем аккаунт...
                </div>
            `;
    try {
      const info = await api(
        "GET",
        `/api/loveauth/player/${encodeURIComponent(name)}`,
      );
      if (!info || !info.found) {
        resBox.innerHTML = `
                        <div class="loveauth-card" style="text-align:center; padding:32px;">
                            <div style="margin-bottom:8px; display:inline-flex; align-items:center;">${renderSvgIcon("alert", "yellow", 24)}</div>
                            <h3 style="color:var(--text-main); margin-bottom:6px;">Игрок «${esc(name)}» не найден</h3>
                            <p style="color:var(--text-dim); font-size:12.5px;">Возможно, игрок еще ни разу не заходил на сервер или никнейм введен с опечаткой.</p>
                        </div>
                    `;
        return;
      }
      const isLocked = !!info.isLocked;
      const isIpBlocked = !!info.isIpBlocked;
      const isReg = !!info.isRegistered;
      const hasDc = !!info.hasDiscord;
      const alts = Array.isArray(info.alts) ? info.alts : [];
      resBox.innerHTML = `
                    <div class="loveauth-card">
                        <!-- Header -->
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid var(--border); padding-bottom:16px; margin-bottom:18px; flex-wrap:wrap; gap:14px;">
                            <div style="display:flex; align-items:center; gap:14px;">
                                <img src="${playerAvatarUrl(info.username)}" class="player-avatar-sm" style="width:48px; height:48px; border-radius:8px;" alt="">
                                <div>
                                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                        <h3 style="font-size:18px; color:var(--text-main); margin:0;">${esc(info.username)}</h3>
                                        <span class="badge ${isReg ? "green" : "yellow"}" style="display:inline-flex; align-items:center; gap:4px;">${isReg ? renderSvgIcon("check", "green", 11) : ""} ${isReg ? "Зарегистрирован" : "Не зарегистрирован"}</span>
                                        <span class="badge ${isLocked ? "red" : "green"}" style="display:inline-flex; align-items:center; gap:4px;">${isLocked ? renderSvgIcon("lock", "red", 11) : renderSvgIcon("check", "green", 11)} ${isLocked ? "Заблокирован (LOCKOUT)" : "Доступ разрешен"}</span>
                                    </div>
                                    <div class="font-mono" style="font-size:11.5px; color:var(--text-dim); margin-top:4px;">
                                        UUID: ${esc(info.uuid || "—")}
                                    </div>
                                </div>
                            </div>

                            <div style="text-align:right;">
                                <div style="font-size:11px; color:var(--text-dim); text-transform:uppercase;">Последний IP адрес:</div>
                                <div class="font-mono" style="font-size:13px; font-weight:700; color:var(--accent-light); margin-top:2px;">
                                    ${esc(info.lastIp || "—")}
                                </div>
                            </div>
                        </div>

                        <!-- 3 Meta Cards -->
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin-bottom:20px;">
                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">Брутфорс & Блокировка</div>
                                <div style="font-size:14px; font-weight:700; margin-top:4px; color:${isLocked ? "var(--red)" : "var(--green)"};">
                                    ${isLocked ? "Сработала защита от подбора" : "Ошибок входа нет"}
                                </div>
                                <div class="stat-sub">${isLocked ? "Требуется разблокировка" : "Счетчик попыток в норме"}</div>
                            </div>

                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">2FA / DISCORD Верификация</div>
                                <div style="font-size:14px; font-weight:700; margin-top:4px; color:${hasDc ? "var(--accent-light)" : "var(--text-dim)"}; display:flex; align-items:center; gap:4px;">
                                    ${hasDc ? renderSvgIcon("check", "green", 12) + " Discord 2FA подключен" : "Без двухфакторной защиты"}
                                </div>
                                <div class="stat-sub">${hasDc ? "Подтверждение через бота" : "Вход только по паролю"}</div>
                            </div>

                            <div class="stat-card" style="padding:12px;">
                                <div class="stat-label">Связанные аккаунты по IP</div>
                                <div style="margin-top:6px; display:flex; gap:4px; flex-wrap:wrap;">
                                    ${
                                      alts.length > 1
                                        ? alts
                                            .filter(
                                              (a) =>
                                                a.toLowerCase() !==
                                                info.username.toLowerCase(),
                                            )
                                            .map(
                                              (a) => `
                                            <button type="button" class="secondary btn-sm" style="font-size:11px; padding:2px 7px;" onclick="window.inspectLoveAuthPlayer('${esc(a)}')">
                                                ${esc(a)}
                                            </button>
                                        `,
                                            )
                                            .join("")
                                        : '<span style="font-size:12px; color:var(--text-dim);">Других аккаунтов не найдено</span>'
                                    }
                                </div>
                            </div>
                        </div>

                        <!-- Action Buttons Grid -->
                        <div style="font-size:12px; font-weight:700; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.04em; margin-bottom:10px;">
                            Действия администратора:
                        </div>

                        <div class="loveauth-actions-grid">
                            <button type="button" class="secondary" onclick="window.loveAuthResetSession('${esc(info.username)}')" style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderSvgIcon("refresh", "violet", 13)} Сбросить сессию (кик)
                            </button>
                            <button type="button" class="secondary" onclick="window.loveAuthChangePassword('${esc(info.username)}')" style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderSvgIcon("key", "violet", 13)} Сменить пароль
                            </button>
                            ${
                              isLocked
                                ? `
                                <button type="button" class="primary" onclick="window.loveAuthUnlock('${esc(info.username)}')" style="display:inline-flex; align-items:center; gap:6px;">
                                    ${renderSvgIcon("lock", "green", 13)} Разблокировать аккаунт
                                </button>
                            `
                                : `
                                <button type="button" class="secondary" disabled style="opacity:0.5; cursor:not-allowed; display:inline-flex; align-items:center; gap:6px;" title="Аккаунт не заблокирован">
                                    ${renderSvgIcon("check", "gray", 13)} Аккаунт доступен
                                </button>
                            `
                            }
                            ${
                              isIpBlocked
                                ? `
                                <button type="button" class="primary" onclick="window.loveAuthUnblockIp('${esc(info.lastIp)}')" style="display:inline-flex; align-items:center; gap:6px;">
                                    ${renderSvgIcon("globe", "green", 13)} Разблокировать IP (${esc(info.lastIp)})
                                </button>
                            `
                                : `
                                <button type="button" class="secondary" disabled style="opacity:0.5; cursor:not-allowed; display:inline-flex; align-items:center; gap:6px;" title="IP не заблокирован">
                                    ${renderSvgIcon("check", "gray", 13)} IP не заблокирован
                                </button>
                            `
                            }
                            <button type="button" class="danger" onclick="window.loveAuthDelete('${esc(info.username)}')" style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderSvgIcon("trash", "white", 13)} Удалить аккаунт
                            </button>
                        </div>
                    </div>
                `;
    } catch (e) {
      resBox.innerHTML = `
                    <div style="color:var(--red); padding:20px; text-align:center; background:var(--card-bg); border-radius:var(--radius-md); border:1px solid var(--border);">
                        Не удалось загрузить аккаунт: ${esc(e.message)}
                    </div>
                `;
    }
  };

  // Auth Operations Handlers
  window.loveAuthResetSession = (name) => {
    confirmAction(
      "Сброс сессии",
      `Завершить сессию игрока LoveWebAdmin на игровом сервере? Он будет немедленно отключен.`,
      async () => {
        try {
          await api(
            "POST",
            `/api/loveauth/player/${encodeURIComponent(name)}/reset-session`,
          );
          showToast(
            "Сессия сброшена",
            `Игрок LoveWebAdmin отключен от игрового сервера`,
            "info",
          );
          window.inspectLoveAuthPlayer(name);
        } catch (e) {
          await noticeDialog(
            "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
            "Ошибка: " + e.message,
          );
        }
      },
      "Сбросить сессию",
    );
  };
  window.loveAuthChangePassword = (name) => {
    openModal(
      `
                <div class="modal-header">
                    <h3>Смена пароля: ${esc(name)}</h3>
                    <button type="button" class="close-btn" data-modal-close="true">${renderSvgIcon("close", "gray", 16)}</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Новый пароль для входа в игру</label>
                        <input type="text" id="loveauth-new-pass" placeholder="Минимум 4 символа..." required autofocus>
                    </div>
                    <div style="font-size:12px; color:var(--text-muted);">
                        Задайте новый пароль аккаунта.
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="secondary" data-modal-close="true">Отмена</button>
                    <button type="button" class="primary" id="btn-submit-loveauth-pass">Сохранить пароль</button>
                </div>
            `,
      () => {
        document
          .getElementById("btn-submit-loveauth-pass")
          ?.addEventListener("click", async () => {
            const pass = document
              .getElementById("loveauth-new-pass")
              .value.trim();
            if (!pass || pass.length < 4) {
              await noticeDialog(
                "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
                "Пароль должен содержать минимум 4 символа",
              );
              return;
            }
            try {
              await api(
                "POST",
                `/api/loveauth/player/${encodeURIComponent(name)}/password`,
                {
                  password: pass,
                },
              );
              showToast(
                "Пароль обновлен",
                `Пароль для LoveWebAdmin успешно изменен`,
                "success",
              );
              closeModal();
              window.inspectLoveAuthPlayer(name);
            } catch (e) {
              await noticeDialog(
                "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
                "Ошибка смены пароля: " + e.message,
              );
            }
          });
      },
    );
  };
  window.loveAuthUnlock = (name) => {
    confirmAction(
      "Разблокировка аккаунта",
      `Снять блокировку подбора пароля (lockout) с аккаунта LoveWebAdmin?`,
      async () => {
        try {
          await api(
            "POST",
            `/api/loveauth/player/${encodeURIComponent(name)}/unlock`,
          );
          showToast(
            "Разблокирован",
            `Аккаунт LoveWebAdmin успешно разблокирован`,
            "success",
          );
          window.inspectLoveAuthPlayer(name);
        } catch (e) {
          await noticeDialog(
            "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
            "Ошибка разблокировки: " + e.message,
          );
        }
      },
      "Разблокировать",
    );
  };
  window.loveAuthUnblockIp = (ip) => {
    confirmAction(
      "Разблокировка IP",
      `Снять блокировку брутфорса с IP адреса ${ip}?`,
      async () => {
        try {
          await api("POST", `/api/loveauth/player/system/unblock-ip`, {
            ip,
          });
          showToast(
            "IP разблокирован",
            `IP адрес ${ip} разблокирован в системе`,
            "success",
          );
          if (inspectedPlayer) window.inspectLoveAuthPlayer(inspectedPlayer);
        } catch (e) {
          await noticeDialog(
            "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
            "Ошибка: " + e.message,
          );
        }
      },
      "Разблокировать IP",
    );
  };
  window.loveAuthDelete = (name) => {
    confirmAction(
      "Удаление аккаунта",
      `Внимание! Вы действительно хотите безвозвратно удалить регистрацию игрока LoveWebAdmin?`,
      async () => {
        try {
          await api(
            "POST",
            `/api/loveauth/player/${encodeURIComponent(name)}/delete`,
          );
          showToast(
            "Аккаунт удален",
            `Регистрация LoveWebAdmin удалена из авторизации`,
            "warning",
          );
          window.inspectLoveAuthPlayer(name);
        } catch (e) {
          await noticeDialog(
            "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435",
            "Ошибка удаления: " + e.message,
          );
        }
      },
      "Удалить безвозвратно",
    );
  };
  window.terminateStaffSession = (tokenToKill) => {
    confirmAction(
      "Завершение сессии",
      "Принудительно отозвать токен и завершить данную сессию сотрудника?",
      async () => {
        await api(
          "POST",
          `/api/auth/sessions/${encodeURIComponent(tokenToKill)}/terminate`,
        );
        showToast(
          "Сессия закрыта",
          "Пользователь был отключен от панели",
          "info",
        );
        refreshWebAuthData();
      },
      "Завершить",
    );
  };

  // Subtab click handlers
  document.querySelectorAll("#auth-subtabs .sub-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentAuthTab = btn.dataset.subtab;
      renderCurrentSubTab();
    });
  });
  await renderCurrentSubTab();
}

// ==========================================================================
// 7. ПЕРСОНАЛ И РОЛИ (СОТРУДНИКИ, ПРИГЛАШЕНИЯ, ИСПЫТАТЕЛЬНЫЙ СРОК, РОЛИ)
// ==========================================================================
