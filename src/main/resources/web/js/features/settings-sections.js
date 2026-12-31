// Small independent forms for global configuration and personal delivery preferences.
const scopes = {
  blacklist: {
    title: "Команды веб-консоли",
    intro:
      "Запреты действуют при выполнении команд через панель. Игровые команды и права игроков не меняются. Доступ к консоли дополнительно требует отдельного права.",
    permission: "MANAGE_SECURITY_SETTINGS",
    groups: [
      [
        "Запрещённые команды",
        [
          [
            "commandBlacklist",
            "Список запретов",
            "list",
            "По одной команде на строку, без /. Например: stop, restart или op. Укажите также используемые вами варианты с пространством имён. Пустой список не запрещает команды через этот фильтр.",
            [],
          ],
        ],
      ],
    ],
  },
  "panel-security": {
    title: "Общие правила входа",
    intro:
      "Применяются ко всем сотрудникам панели. Пароль, резервные коды и личные сессии меняются отдельно в разделе «Пароль и вход».",
    permission: "MANAGE_SECURITY_SETTINGS",
    groups: [
      [
        "Защита входа",
        [
          [
            "strictIp",
            "Привязывать сессию к IP",
            "checkbox",
            "При смене адреса потребуется повторный вход. Учитывайте мобильные сети и VPN сотрудников.",
            false,
          ],
          [
            "cloudflareProxy",
            "Учитывать заголовки Cloudflare (CF-Connecting-IP)",
            "checkbox",
            "Определять реальный IP клиента из заголовков Cloudflare, если запрос пришёл с узла Cloudflare или доверенного прокси.",
            true,
          ],
          [
            "trustedProxies",
            "Доверенные прокси (IP или CIDR)",
            "list",
            "По одному адресу на строку (например 127.0.0.1 и ::1 для cloudflared/Nginx). От этих адресов принимаются CF-Connecting-IP и X-Forwarded-For.",
            ["127.0.0.1", "::1"],
          ],
          [
            "minPasswordLength",
            "Минимальная длина пароля",
            "number",
            "Требование к новым паролям сотрудников, от 12 до 32 символов.",
            12,
            12,
            32,
          ],
          [
            "loginMaxAttempts",
            "Попыток входа до блокировки",
            "number",
            "Защита от перебора паролей.",
            5,
            1,
            20,
          ],
          [
            "loginLockoutMinutes",
            "Блокировка входа, минут",
            "number",
            "Время ожидания после превышения числа попыток.",
            15,
            1,
            1440,
          ],
        ],
      ],
    ],
  },
  maintenance: {
    title: "Обслуживание веб-панели",
    intro:
      "Ограничивает доступ к сайту. Minecraft-сервер продолжает работать; вход игроков не меняется. Доступ сохраняется у управляющего и сотрудников с правом обхода обслуживания.",
    permission: "MANAGE_MAINTENANCE",
    groups: [
      [
        "Доступ к панели",
        [
          [
            "maintenanceEnabled",
            "Включить обслуживание панели",
            "checkbox",
            "Остальные сотрудники временно не смогут работать с панелью.",
            false,
          ],
          [
            "maintenanceMessage",
            "Сообщение сотрудникам",
            "text",
            "Объясните причину и ожидаемое время окончания работ.",
            "Ведутся технические работы",
          ],
        ],
      ],
    ],
  },
  server: {
    title: "Веб-панель",
    intro:
      "Адрес и порт определяют, где открывается сайт. Внешний адрес нужен для ссылок из Discord. Смена адреса, порта и внешнего URL применяется после перезапуска.",
    permission: "MANAGE_PANEL_SETTINGS",
    groups: [
      [
        "Доступ к сайту",
        [
          [
            "webEnabled",
            "Включить веб-сайт",
            "checkbox",
            "Отключение вступит в силу после перезапуска; текущая страница останется доступна до него.",
            true,
          ],
          [
            "webHost",
            "Адрес прослушивания",
            "text",
            "0.0.0.0 — все интерфейсы; 127.0.0.1 — только эта машина или локальный обратный прокси.",
            "0.0.0.0",
          ],
          [
            "webPort",
            "Порт сайта",
            "number",
            "Свободный TCP-порт. При внешнем доступе откройте его в настройках хостинга.",
            8080,
            1,
            65535,
          ],
          [
            "webPublicUrl",
            "Внешний адрес сайта",
            "url",
            "Полный адрес, например https://panel.example.com. Пусто — ссылки из Discord не добавляются.",
            "",
          ],
        ],
      ],
      [
        "Сессии и журнал",
        [
          [
            "sessionLifetimeMinutes",
            "Срок веб-сессии, минут",
            "number",
            "Используется для новых сессий. После истечения потребуется обычный вход с 2FA.",
            60,
            5,
            43200,
          ],
          [
            "keepLogCount",
            "Записей серверного журнала в SQLite",
            "number",
            "Ограничивает хранимую историю серверного журнала; не является лимитом истории дел.",
            5000,
            500,
            50000,
          ],
        ],
      ],
    ],
  },
  discord: {
    title: "Бот и обращения Discord",
    intro:
      "Бот подключается на сервере. Здесь задаются каналы, правила обращений и уведомления сотрудников.",
    permission: "MANAGE_INTEGRATIONS",
    groups: [
      [
        "Панель обращений и персонал",
        [
          [
            "discordPanelChannelId",
            "Текстовый канал с кнопками обращений",
            "text",
            "ПКМ по текстовому каналу Discord → «Скопировать ID». Нужен режим разработчика Discord. Пусто — постоянная панель выключена.",
            "",
          ],
          [
            "discordQueueChannelId",
            "Закрытый канал очереди персонала",
            "text",
            "Другой текстовый канал: краткие карточки и назначение ответственного. Пусто — очередь не публикуется.",
            "",
          ],
          [
            "discordTicketCategoryId",
            "Категория Discord для каналов обращений",
            "text",
            "ПКМ по категории → «Скопировать ID». Пусто — берётся категория из настроек LoveCore.",
            "",
          ],
          [
            "discordSupportEnabled",
            "Кнопка «Поддержка» в панели",
            "checkbox",
            "Третья кнопка под сообщением в канале обращений.",
            true,
          ],
          [
            "discordSupervisorRoleIds",
            "Discord ID ролей руководства",
            "list",
            "По одному ID роли на строку, максимум 20. Это доступ к каналам; права сотрудника в веб-панели проверяются отдельно.",
            [],
          ],
        ],
      ],
      [
        "Сроки ожидания",
        [
          [
            "discordStaffReminderMinutes",
            "Напомнить сотруднику через, минут",
            "number",
            "0 отключает напоминание. Таймер никогда не принимает решение и не закрывает дело.",
            20,
            0,
            43200,
          ],
          [
            "discordStaffEscalationMinutes",
            "Напомнить руководству через, минут",
            "number",
            "Не раньше напоминания сотруднику. 0 отключает этот порог.",
            60,
            0,
            43200,
          ],
          [
            "discordPlayerReminderMinutes",
            "Напомнить игроку через, минут",
            "number",
            "2880 минут — 48 часов. 0 отключает напоминание; отсутствие ответа не выносит вердикт.",
            2880,
            0,
            43200,
          ],
        ],
      ],
      [
        "Уведомления о делах",
        [
          [
            "discordReportsChannelId",
            "Дополнительный канал жалоб",
            "text",
            "ID текстового канала уведомлений; не категория тикетов. Можно оставить пустым.",
            "",
          ],
          [
            "discordAppealsChannelId",
            "Дополнительный канал апелляций",
            "text",
            "ID текстового канала уведомлений. Можно оставить пустым.",
            "",
          ],
        ],
      ],
      [
        "Тихие часы персонала",
        [
          [
            "discordQuietEnabled",
            "Откладывать служебные личные сообщения ночью",
            "checkbox",
            "Уведомления игроку о наказании не задерживаются. Личные предпочтения сотрудника также учитываются.",
            false,
          ],
          [
            "discordQuietStartHour",
            "Начало, час",
            "number",
            "От 0 до 23. Например, 23 означает 23:00.",
            23,
            0,
            23,
          ],
          [
            "discordQuietEndHour",
            "Окончание, час",
            "number",
            "Можно указать время следующего дня. Одинаковые часы не создают период тишины.",
            8,
            0,
            23,
          ],
          [
            "discordQuietTimezone",
            "Часовой пояс",
            "text",
            "Например Europe/Moscow, Europe/Kyiv или UTC. Используйте название часового пояса, а не текущий час.",
            "Europe/Moscow",
          ],
        ],
      ],
    ],
  },
  preview: {
    title: "Центр проверок",
    intro:
      "Три режима. «Интерфейс»: модель в браузере, ничего не отправляет и не трогает данные. «Песочница сервера»: отдельная база с тестовыми данными, рабочие данные не меняются. «Discord»: настоящий бот, но только в тестовой категории и для тестовых пользователей; здесь же можно посмотреть сообщения бота как в Discord и их сырой JSON. Вход и 2FA рабочего сайта не отключаются.",
    permission: "MANAGE_PREVIEW",
    groups: [
      [
        "Песочница",
        [
          [
            "previewEnabled",
            "Включить Preview",
            "checkbox",
            "Открывает /preview/. Доступ к серверным песочницам требует отдельного права сотрудника.",
            false,
          ],
        ],
      ],
      [
        "Подключение тестового Discord",
        [
          [
            "previewCategoryId",
            "1. ID отдельной тестовой категории",
            "text",
            "Создайте категорию Discord. Она должна отличаться от рабочих категорий тикетов.",
            "",
          ],
          [
            "previewChannelId",
            "2. ID текстового канала внутри категории",
            "text",
            "Создайте текстовый канал внутри категории выше. У канала ДРУГОЙ ID; вставлять сюда ID категории нельзя.",
            "",
          ],
          [
            "previewAllowedUserIds",
            "3. Discord ID тестировщиков",
            "list",
            "По одному ID пользователя на строку, максимум 10. Нужен хотя бы один для настоящих отправок. Это не роли и не Minecraft UUID.",
            [],
          ],
        ],
      ],
    ],
  },
};
// Ключ настройки в интерфейсе → путь в config.yml и признак «нужен перезапуск» (см. PanelSettings.java).
const CONFIG_PATHS = {
  webEnabled: ["web.enabled", true],
  webHost: ["web.host", true],
  webPort: ["web.port", true],
  webPublicUrl: ["web.public-url", true],
  sessionLifetimeMinutes: ["web.session-lifetime-minutes", false],
  keepLogCount: ["logs.keep-count", false],
  strictIp: ["security.strict-ip", false],
  cloudflareProxy: ["security.cloudflare-proxy", false],
  trustedProxies: ["security.trusted-proxies", false],
  staffCommandIgnore: ["logs.staff-command-ignore", false],
  minPasswordLength: ["security.password.min-length", false],
  loginMaxAttempts: ["security.login.max-attempts", true],
  loginLockoutMinutes: ["security.login.lockout-minutes", true],
  commandBlacklist: ["security.command-blacklist", false],
  corsAllowedOrigins: ["security.cors.allowed-origins", true],
  previewEnabled: ["preview.enabled", false],
  previewCategoryId: ["preview.discord.category-id", true],
  previewChannelId: ["preview.discord.channel-id", true],
  previewAllowedUserIds: ["preview.discord.allowed-user-ids", true],
  discordPanelChannelId: ["discord.tickets.panel-channel-id", true],
  discordQueueChannelId: ["discord.tickets.queue-channel-id", true],
  discordTicketCategoryId: ["discord.tickets.category-id", true],
  discordSupportEnabled: ["discord.tickets.support.enabled", true],
  discordSupervisorRoleIds: ["discord.tickets.supervisor-role-ids", true],
  discordStaffReminderMinutes: ["discord.tickets.waiting.staff-reminder-minutes", true],
  discordStaffEscalationMinutes: ["discord.tickets.waiting.staff-escalation-minutes", true],
  discordPlayerReminderMinutes: ["discord.tickets.waiting.player-reminder-minutes", true],
  discordReportsTransport: ["discord.reports-transport", false],
  discordReportsChannelId: ["discord.reports-channel-id", false],
  discordAppealsChannelId: ["discord.appeals-channel-id", false],
  discordQuietEnabled: ["discord.notifications.quiet-hours.enabled", true],
  discordQuietStartHour: ["discord.notifications.quiet-hours.start-hour", true],
  discordQuietEndHour: ["discord.notifications.quiet-hours.end-hour", true],
  discordQuietTimezone: ["discord.notifications.quiet-hours.timezone", true],
};

export function renderSettingsSection(
  host,
  kind,
  { api, config, hasPerm, onSaved, drafts = {}, unavailable, notify, secondFactorMissing },
) {
  const schema = scopes[kind];
  host.replaceChildren();
  host.classList.add("settings-section");
  const heading = document.createElement("h4");
  heading.textContent = schema.title;
  const intro = document.createElement("p");
  intro.className = "settings-help";
  intro.textContent = schema.intro;
  host.append(heading, intro);
  // The server refuses config changes without 2FA: say it before the person types, not after.
  if (secondFactorMissing && hasPerm(schema.permission)) {
    const warning = document.createElement("p");
    warning.className = "settings-blocked";
    warning.setAttribute("role", "alert");
    warning.innerHTML =
      'Изменения здесь не сохранятся: у вашей учётной записи не включена 2FA. <button type="button" class="secondary btn-sm">Включить 2FA</button>';
    warning.querySelector("button").addEventListener("click", () => window.navigateTo("settings:security"));
    host.append(warning);
  }
  const form = document.createElement("form"),
    status = document.createElement("p");
  form.className = "settings-cards";
  status.setAttribute("role", "status");
  status.className = "settings-save-status";
  const fields = new Map(),
    original = {};
  const markDirty = () => {
    drafts[kind] = read();
    const changed = Object.entries(drafts[kind]).some(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key]),
    );
    savebar.hidden = !changed && !status.textContent;
    if (changed) status.textContent = "Есть несохранённые изменения.";
  };
  for (const [title, items] of schema.groups) {
    const card = document.createElement("section");
    card.className = "settings-group";
    const legend = document.createElement("h5");
    legend.className = "settings-group-title";
    legend.textContent = title;
    card.append(legend);
    for (const [key, label, type, help, fallback, min, max] of items) {
      const wrap = document.createElement("div");
      wrap.className = "settings-row" + (type === "list" ? " settings-row--wide" : "");
      const text = document.createElement("div");
      text.className = "settings-row-text";
      const caption = document.createElement("label");
      caption.htmlFor = "setting-" + key;
      caption.textContent = label;
      const input = document.createElement(
        type === "list" ? "textarea" : type === "select" ? "select" : "input",
      );
      input.id = "setting-" + key;
      const value = drafts[kind]?.[key] ?? config[key] ?? fallback;
      original[key] = config[key] ?? fallback;
      if (type === "select")
        for (const [v, optionText] of min) {
          const option = document.createElement("option");
          option.value = v;
          option.textContent = optionText;
          input.append(option);
        }
      else if (type !== "list") input.type = type;
      if (type === "checkbox") {
        input.checked = !!value;
        input.setAttribute("switch", "");
        input.setAttribute("role", "switch");
      } else
        input.value =
          type === "list"
            ? Array.isArray(value)
              ? value.join("\n")
              : ""
            : String(value);
      if (type === "number") {
        input.min = min;
        input.max = max;
        input.step = "1";
        input.required = true;
      }
      if (type === "list") input.rows = 4;
      const note = document.createElement("p");
      note.className = "settings-help";
      note.id = input.id + "-help";
      note.textContent = help;
      input.setAttribute("aria-describedby", note.id);
      text.append(caption, note);
      const meta = CONFIG_PATHS[key];
      if (meta) {
        const where = document.createElement("p");
        where.className = "settings-meta";
        where.innerHTML = `<code>config.yml → ${meta[0]}</code>${meta[1] ? '<span class="settings-restart">нужен перезапуск</span>' : ""}`;
        text.append(where);
      }
      const control = document.createElement("div");
      control.className = "settings-row-control";
      control.append(input);
      wrap.append(text, control);
      input.disabled = !!unavailable || !hasPerm(schema.permission);
      fields.set(key, { input, type, label });
      card.append(wrap);
      input.addEventListener("input", markDirty);
      input.addEventListener("change", markDirty);
    }
    form.append(card);
  }
  function read() {
    const data = {};
    for (const [key, { input, type }] of fields)
      data[key] =
        type === "checkbox"
          ? input.checked
          : type === "number"
            ? Number(input.value)
            : type === "list"
              ? input.value
                  .split(/[\n,]/)
                  .map((s) => s.trim())
                  .filter(Boolean)
              : input.value.trim();
    return data;
  }
  const savebar = document.createElement("div");
  savebar.className = "settings-savebar";
  savebar.hidden = true;
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary";
  save.textContent = "Сохранить настройки";
  save.disabled = !!unavailable || !hasPerm(schema.permission);
  const discard = document.createElement("button");
  discard.type = "button";
  discard.className = "secondary";
  discard.textContent = "Сбросить";
  discard.addEventListener("click", () => {
    for (const [key, field] of fields) {
      if (field.type === "checkbox") field.input.checked = !!original[key];
      else
        field.input.value =
          field.type === "list" ? (original[key] || []).join("\n") : String(original[key] ?? "");
    }
    delete drafts[kind];
    status.textContent = "";
    savebar.hidden = true;
  });
  const actions = document.createElement("div");
  actions.className = "settings-savebar-actions";
  actions.append(discard, save);
  savebar.append(status, actions);
  form.append(savebar);
  host.append(form);
  // Справа — переход по группам этой страницы (на узких экранах скрыт).
  const groupCards = [...form.querySelectorAll(".settings-group")];
  if (groupCards.length > 1) {
    const toc = document.createElement("nav");
    toc.className = "settings-toc";
    toc.setAttribute("aria-label", "Разделы страницы");
    groupCards.forEach((card, index) => {
      card.id = `settings-group-${kind}-${index}`;
      const link = document.createElement("a");
      link.href = "#" + card.id;
      link.textContent = card.querySelector(".settings-group-title")?.textContent || `Раздел ${index + 1}`;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        card.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        toc.querySelectorAll("a").forEach((item) => item.removeAttribute("aria-current"));
        link.setAttribute("aria-current", "true");
      });
      toc.append(link);
    });
    toc.firstElementChild.setAttribute("aria-current", "true");
    toc.hidden = true;
    host.append(toc);
    // Переключатель групп нужен, только когда страница не помещается в экран
    setTimeout(() => {
      toc.hidden = form.getBoundingClientRect().bottom <= window.innerHeight;
    }, 350);
  }
  if (drafts[kind]) {
    status.textContent = "Есть несохранённые изменения.";
    savebar.hidden = false;
  }
  if (unavailable) {
    status.textContent =
      "Настройки не загружены: " +
      unavailable +
      ". Сохранение недоступно, чтобы не заменить значения шаблоном.";
    savebar.hidden = false;
  }
  if (kind === "discord") {
    const link = document.createElement("a");
    link.href = "/deliveries.html";
    link.textContent = "Открыть диагностику и публикацию панели обращений";
    host.append(link);
  }
  if (kind === "preview") {
    const link = document.createElement("a");
    link.href = "/preview/";
    link.textContent = "Открыть Preview и проверки Discord";
    host.append(link);
  }
  let saving = false;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const data = read(),
      patch = {};
    for (const [key, value] of Object.entries(data)) {
      if (JSON.stringify(value) !== JSON.stringify(original[key]))
        patch[key] = value;
    }
    if (!Object.keys(patch).length) {
      status.textContent = "Изменений нет.";
      savebar.hidden = false;
      return;
    }
    saving = true;
    save.disabled = true;
    for (const field of fields.values()) field.input.disabled = true;
    status.textContent = "Сохранение…";
    try {
      const response = await api("POST", "/api/server/config", patch);
      Object.assign(config, response);
      onSaved(response);
      delete drafts[kind];
      for (const [key, field] of fields) {
        original[key] = response[key] ?? data[key];
        if (field.type === "checkbox") field.input.checked = !!original[key];
        else
          field.input.value =
            field.type === "list"
              ? original[key].join("\n")
              : String(original[key]);
      }
      status.textContent = response.restartRequiredFields?.length
        ? "Сохранено в config.yml. Для применения изменённых каналов, адреса сайта или правил требуется перезапуск плагина/сервера."
        : "Настройки сохранены.";
      notify?.("Сохранено", status.textContent, "success");
    } catch (error) {
      status.textContent = "Не сохранено: " + error.message;
      notify?.("Не сохранено", error.message, "error");
    } finally {
      saving = false;
      save.disabled = false;
      for (const [key, field] of fields)
        field.input.disabled = !!unavailable || !hasPerm(schema.permission);
    }
  };
}

export function renderPersonalNotifications(
  host,
  { api, me, preferences, onSaved },
) {
  host.replaceChildren();
  host.classList.add("settings-section");
  host.innerHTML =
    '<h4>Мои уведомления Discord</h4><p class="settings-help">Эти переключатели влияют только на ваши личные сообщения от бота. Они не изменяют серверные каналы, роли или уведомления других сотрудников.</p>';
  const account = document.createElement("p");
  account.className = "settings-help";
  account.textContent = me.discordVerified
    ? "Подтверждённый аккаунт: " + me.discordId
    : "Discord не привязан. Сначала подтвердите привязку аккаунта через сервер.";
  host.append(account);
  const form = document.createElement("form");
  form.className = "settings-card";
  for (const [key, text, hint] of [
    ["discordNotifyReports", "Новые жалобы", "Личное сообщение от бота о каждой новой жалобе."],
    ["discordNotifyTickets", "Апелляции", "Личное сообщение от бота об апелляциях."],
  ]) {
    const label = document.createElement("label");
    label.className = "setting-row";
    const copy = document.createElement("span");
    const title = document.createElement("b");
    title.textContent = text;
    const small = document.createElement("small");
    small.textContent = hint;
    copy.append(title, small);
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.className = "setting-switch";
    input.name = key;
    input.checked = preferences[key] === true;
    input.disabled = !me.discordVerified;
    label.append(copy, input);
    form.append(label);
  }
  const status = document.createElement("p");
  status.className = "settings-help";
  status.setAttribute("role", "status");
  host.append(form, status);
  let saving = false;
  // Saves on every change, there is no separate button
  form.onchange = async () => {
    if (saving) return;
    saving = true;
    for (const input of form.querySelectorAll("input")) input.disabled = true;
    try {
      const next = { ...preferences };
      delete next.discordId;
      for (const input of form.querySelectorAll("input"))
        next[input.name] = input.checked;
      await api("PUT", "/api/me/preferences", { uiPreferences: next });
      Object.assign(preferences, next);
      onSaved(next);
      status.textContent = "Личные уведомления сохранены.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      saving = false;
      for (const input of form.querySelectorAll("input"))
        input.disabled = !me.discordVerified;
    }
  };
}
