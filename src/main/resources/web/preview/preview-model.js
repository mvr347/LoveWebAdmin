/* Pure local simulator. No fetch, Bukkit, database, command execution or Discord transport. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LovePreviewModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const fail = (status, message) => {
    throw Object.assign(new Error(message), { status });
  };
  const permissions = [
    "VIEW_CONTENT", "MANAGE_CONTENT", "PUBLISH_CONTENT",
    "VIEW_SERVER_LOGS",
    "VIEW_WEB_LOGS",
    "VIEW_STATS",
    "EXECUTE_COMMANDS",
    "MANAGE_ADMINS",
    "MANAGE_ROLES",
    "MANAGE_PASSWORDS",
    "VIEW_BANS",
    "MANAGE_BANS",
    "MANAGE_MUTES",
    "VIEW_APPEALS",
    "MANAGE_APPEALS",
    "VIEW_PLAYERS",
    "MANAGE_PLAYERS",
    "MANAGE_BEHAVIOR",
    "VIEW_PLAYER_IP",
    "VIEW_PLAYER_INVENTORY",
    "CONFISCATE_ITEMS",
    "RESTORE_ITEMS",
    "FREEZE_PLAYERS",
    "TELEPORT_PLAYERS",
    "CHANGE_GAMEMODE",
    "KICK_PLAYERS",
    "KILL_PLAYERS",
    "VIEW_ANALYTICS",
    "MANAGE_LOVEAUTH",
    "VIEW_VESUVIO",
    "VIEW_VESUVIO_ADVANCED",
    "MANAGE_VESUVIO",
    "MANAGE_LOCKDOWN",
    "VIEW_STAFF_AUDIT",
    "VIEW_ECONOMY",
    "MANAGE_ECONOMY",
    "VIEW_CHATFILTER",
    "MANAGE_CHATFILTER",
    "VIEW_REPORTS",
    "MANAGE_REPORTS",
    "MANAGE_API",
    "VIEW_SERVER_SETTINGS",
    "MANAGE_PANEL_SETTINGS",
    "MANAGE_SERVER_SETTINGS",
    "MANAGE_SECURITY_SETTINGS",
    "MANAGE_INTEGRATIONS",
    "MANAGE_MAINTENANCE",
    "MANAGE_WHITELIST",
    "MANAGE_OPERATORS",
    "MANAGE_PREVIEW",
    "REVIEW_VESUVIO_SAMPLES",
    "MANAGE_VESUVIO_MODELS",
    "VIEW_SERVER_INTERNALS",
    "VIEW_CORE",
    "BYPASS_MAINTENANCE",
  ];
  function seed(now) {
    const roles = [
      {
        id: 1,
        name: "Управляющий",
        isOwner: true,
        permissions,
        color: "#a78bfa",
        description: "Все права в превью",
      },
      {
        id: 2,
        name: "Модератор",
        isOwner: false,
        permissions: [
          "VIEW_STATS",
          "VIEW_PLAYERS",
          "VIEW_BANS",
          "MANAGE_BANS",
          "VIEW_REPORTS",
          "MANAGE_REPORTS",
          "VIEW_APPEALS",
          "MANAGE_APPEALS",
          "VIEW_PLAYER_INVENTORY",
          "CONFISCATE_ITEMS",
          "RESTORE_ITEMS",
          "FREEZE_PLAYERS",
          "KICK_PLAYERS",
        ],
        color: "#60a5fa",
      },
      {
        id: 3,
        name: "Наблюдатель",
        isOwner: false,
        permissions: [
          "VIEW_STATS",
          "VIEW_PLAYERS",
          "VIEW_BANS",
          "VIEW_REPORTS",
        ],
        color: "#94a3b8",
      },
    ];
    const admins = ["PreviewOwner", "PreviewModerator", "PreviewReader"].map(
      (username, i) => ({
        id: i + 1,
        username,
        roleId: i + 1,
        status: "ACTIVE",
        totpEnabled: true,
        trustedIps: [{ id: 1, ip: "192.0.2.1", label: "Основной", createdAt: now - 86400, lastUsedAt: now }],
        createdAt: now - 86400,
        lastLoginAt: now,
        uiPreferences: {
          discordNotifyReports: true,
          discordNotifyTickets: true,
        },
      }),
    );
    const players = ["Ada123", "Lovelace69", "Traveller"].map((name, i) => ({
      name,
      uuid: `00000000-0000-4000-8000-00000000000${i + 1}`,
      isOnline: i < 2,
      online: i < 2,
      ping: 24 + i * 13,
      ip: "192.0.2." + (10 + i),
      behavior: {
        available: true,
        politenessPoints: 3500 + (1 - i) * 450,
        politenessLevel: i === 2 ? 2 : 4,
        politenessLevelName: i === 2 ? "Сдержанный" : "Дружелюбный",
        playstylePoints: 4000 + (1 - i) * 300,
        playstyleLevel: 4,
        playstyleLevelName: "Миролюбивый",
        maxPoints: 7000,
        history: [
          { id: 1, action: "PRAISE", timestamp: now - 3600, giverName: "Lovelace69", details: "" },
        ],
      },
      playtimeSeconds: 18000 * (i + 1),
      firstJoinedAt: now - 864000,
      lastSeenAt: now - 60 * i,
      health: 20,
      foodLevel: 20,
      level: 16,
      gameMode: "SURVIVAL",
      balance: 25000 * (i + 1),
      hasDiscord: i !== 2,
      discordId: "preview-discord-" + i,
      authLocked: false,
      isFrozen: false,
      vanished: false,
      inventory: [
        {
          slot: 0,
          material: "DIAMOND",
          displayName: "Алмаз",
          amount: 12,
          empty: false,
          fingerprint: "preview-item-" + i,
        },
      ],
      notes: [],
    }));
    return {
      version: 1,
      viewer: 1,
      pendingLogin: null,
      nextId: 10,
      roles,
      admins,
      players,
      bans: [],
      appeals: [],
      reports: [],
      work: {},
      notes: {},
      discussion: {},
      evidence: [],
      deliveries: [],
      logs: [],
      notifications: [],
      invites: [],
      keys: [],
      webhooks: [],
      sessions: [],
      config: {
        previewEnabled: true,
        webPort: 8080,
        webHost: "127.0.0.1",
        sessionLifetimeMinutes: 60,
        keepLogCount: 5000,
        strictIp: false,
        minPasswordLength: 12,
        loginMaxAttempts: 5,
        loginLockoutMinutes: 15,
        commandBlacklist: ["stop", "op"],
        corsAllowedOrigins: [],
        maintenanceEnabled: false,
        maintenanceMessage: "Тестовый режим технических работ",
        webhooksEnabled: false,
      },
      whitelist: { enabled: false, players: [] },
      ops: [],
      templates: {
        ban: "Блокировка №{id}: {player}\n{reason}",
        report: "Жалоба №{id}: {player}",
        appeal: "Апелляция №{id}: {reason}",
        clarification: "Уточнение №{id}: {text}",
      },
      discord: { fail: false, quiet: false },
      scenario: "default",
    };
  }
  function create(options = {}) {
    const clock = options.clock || (() => Math.floor(Date.now() / 1000));
    let state;
    try {
      const saved = options.load?.();
      state = saved && saved.version === 1 ? clone(saved) : seed(clock());
    } catch {
      state = seed(clock());
    }
    state.config ||= {};
    for (const key of Object.keys(state.config))
      if (key.toLowerCase().startsWith("telegram")) delete state.config[key];
    const save = () => options.save?.(clone(state));
    const id = () => state.nextId++;
    const viewer = () =>
      state.admins.find((a) => a.id === state.viewer && a.status === "ACTIVE");
    const role = () => state.roles.find((r) => r.id === viewer()?.roleId);
    const has = (p) =>
      !!viewer() && (role()?.isOwner || role()?.permissions.includes(p));
    const requirePermission = (p) => {
      if (!viewer()) fail(401, "Войдите в тестовый аккаунт");
      if (p && !has(p))
        fail(403, "Недостаточно прав у выбранной тестовой роли");
    };
    const audit = (text) => {
      state.logs.push({
        id: id(),
        actor: viewer()?.username || "Тестовый игрок",
        action: text,
        message: text,
        createdAt: clock(),
        timestamp: clock(),
        level: "INFO",
      });
      state.logs = state.logs.slice(-200);
    };
    const player = (name) =>
      state.players.find(
        (p) => p.name.toLowerCase() === String(name).toLowerCase(),
      ) || fail(404, "Тестовый игрок не найден");
    const getBan = (n) =>
      state.bans.find((b) => b.id === Number(n)) ||
      fail(404, "Блокировка не найдена");
    const getAppeal = (n) =>
      state.appeals.find((a) => a.id === Number(n)) ||
      fail(404, "Апелляция не найдена");
    const getReport = (n) =>
      state.reports.find((r) => r.id === Number(n)) ||
      fail(404, "Жалоба не найдена");
    const reason = (text) => {
      if (typeof text !== "string" || text.trim().length < 5)
        fail(400, "Укажите обоснование (минимум 5 символов)");
      return text.trim();
    };
    const currentWork = (kind, n) =>
      state.work[kind + ":" + n] || {
        assignee: "",
        priority: "NORMAL",
        state: "OPEN",
      };
    const queue = (event, text, type = "player") => {
      state.deliveries.push({
        id: id(),
        event,
        state: "PENDING",
        attempts: 0,
        error: "",
        text,
        type,
      });
      state.deliveries = state.deliveries.slice(-100);
    };
    function me() {
      const a = viewer();
      if (!a) fail(401, "Войдите в тестовый аккаунт");
      return {
        ...clone(a),
        role: role().name,
        roleName: role().name,
        isOwner: role().isOwner,
        permissions: clone(role().permissions),
        discordId: "preview-staff-" + a.id,
        discordVerified: true,
        backupCodesCount: 8,
        last2faIp: "192.0.2.1",
        uiPreferences: clone(a.uiPreferences),
      };
    }
    function createBan(body) {
      if(Number(body.id)>0) {
        const pending=state.bans.find(b=>b.id===Number(body.id)&&b.status==='DRAFT'&&b.pendingDeadline>clock());
        if(!pending)fail(409,'Срок оформления истёк');
        if(body.targetName&&body.targetName.toLowerCase()!==pending.targetName.toLowerCase())fail(400,'Игрок не совпадает с делом');
        const seconds=Number(body.durationSeconds??-1);
        if(seconds!==-1&&(seconds<60||seconds>315360000||pending.createdAt+seconds<=clock()))fail(400,'Недопустимый срок');
        if(!body.ruleReason?.trim())fail(400,'Укажите причину');
        Object.assign(pending,{status:'ACTIVE',ruleReason:body.ruleReason,description:body.description||'',durationSeconds:seconds,expiresAt:seconds<0?-1:pending.createdAt+seconds,isIpBan:true});
        return clone(pending);
      }
      const p = player(
        body.targetName || body.playerName || body.player || "Ada123",
      );
      const duration = Number(body.durationSeconds ?? body.duration ?? -1);
      const b = {
        id: id(),
        targetName: p.name,
        targetUuid: p.uuid,
        creatorName: viewer()?.username || "Система",
        ruleReason: body.ruleReason || body.reason || "Тестовое нарушение",
        description: body.description || "Проверка в превью",
        proofUrls: JSON.stringify(body.proofUrls || []),
        isIpBan: !!body.isIpBan,
        status: "ACTIVE",
        durationSeconds: duration,
        createdAt: clock(),
        expiresAt: duration > 0 ? clock() + duration : -1,
        source: { kind: "STAFF", actor: viewer()?.username || "PreviewOwner" },
        linkedReportId: body.linkedReportId || null,
      };
      state.bans.push(b);
      if (p.hasDiscord)
        queue("ban:" + b.id, "Заблокирован " + p.name + " · " + b.ruleReason);
      if (b.linkedReportId) {
        const r = getReport(b.linkedReportId);
        if (r.status === "PENDING") {
          r.status = "ACCEPTED";
          r.linkedBanId = b.id;
        }
      }
      audit("Выдан тестовый бан №" + b.id);
      return clone(b);
    }
    function createAppeal(body) {
      const b = body.banId
        ? getBan(body.banId)
        : state.bans.find(
            (b) =>
              b.status === "ACTIVE" &&
              b.targetName.toLowerCase() ===
                String(body.playerName).toLowerCase(),
          );
      if (!b || b.status !== "ACTIVE")
        fail(400, "Действующая блокировка не найдена");
      if (state.appeals.some((a) => a.banId === b.id && a.status === "PENDING"))
        fail(409, "Апелляция уже открыта");
      const message = reason(body.reason);
      const a = {
        id: id(),
        banId: b.id,
        playerName: b.targetName,
        playerUuid: b.targetUuid,
        reason: message,
        status: "PENDING",
        createdAt: clock(),
        updatedAt: clock(),
        accountVerified: body.accountVerified === true,
        messages: [],
        accessToken: "preview-author-" + id(),
        discordChannelId: "preview-channel-" + id(),
      };
      a.messages.push({
        id: id(),
        authorName: a.playerName,
        isStaff: false,
        message,
        createdAt: clock(),
      });
      state.appeals.push(a);
      queue("ticket:" + a.id, "Создание тестового тикета");
      audit("Создана апелляция №" + a.id);
      return clone(a);
    }
    function publicAppeal(a) {
      const b = getBan(a.banId);
      const result = {
        ...clone(a),
        reviews: publicReviews("appeal", a.id),
        banReason: b.ruleReason,
        banCreator: b.creatorName,
        banStatus: b.status,
        banExpiresAt: b.expiresAt,
      };
      delete result.accessToken;
      return result;
    }
    function createReport() {
      const target = player("Ada123"),
        reporter = player("Traveller");
      const r = {
        id: id(),
        targetName: target.name,
        targetUuid: target.uuid,
        reporterName: reporter.name,
        reporterUuid: reporter.uuid,
        reasons: ["Нарушение правил"],
        description: "Тестовая жалоба с контекстом чата",
        status: "PENDING",
        createdAt: clock(),
        reputationDeducted: 0,
        isRecent: true,
        resolvedBy: null,
        resolvedAt: 0,
      };
      state.reports.push(r);
      queue("staff:report:" + r.id, "Новая жалоба №" + r.id, "staff");
      audit("Подана жалоба №" + r.id);
      return r;
    }
    function author(a, headers) {
      return headers["x-appeal-token"] === a.accessToken;
    }
    function independentCase(kind, c) {
      const name = viewer().username.toLowerCase();
      if (
        kind === "report"
          ? c.targetName.toLowerCase() === name
          : getBan(c.banId).source?.kind === "STAFF" &&
            String(getBan(c.banId).source.actor).toLowerCase() === name
      )
        fail(
          409,
          "Собственное наказание или жалобу на себя рассматривает другой сотрудник",
        );
    }
    function reviewImageMime(encoded) {
      let bytes;
      try {
        bytes = atob(encoded);
      } catch {
        fail(400, "Некорректный файл скриншота");
      }
      if (bytes.length > 700000) fail(400, "Скриншот до 700 КБ");
      if (bytes.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
      if (bytes.startsWith("\xff\xd8") && bytes.endsWith("\xff\xd9"))
        return "image/jpeg";
      if (bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP")
        return "image/webp";
      fail(400, "Поддерживаются PNG, JPEG и WebP");
    }
    function requestReview(kind, c, actor, body) {
      if (["PENDING", "DECIDING"].includes(c.status))
        fail(409, "Дело ещё рассматривается");
      state.reviewRequests ||= [];
      if (
        state.reviewRequests.some(
          (r) =>
            r.kind === kind &&
            r.case_id === c.id &&
            ["PENDING", "PROCESSING"].includes(r.state),
        )
      )
        fail(409, "Дополнение уже ожидает рассмотрения");
      const text = String(body.text || "").trim();
      if (text.length < 10 || text.length > 2000)
        fail(400, "Опишите новые доказательства (10–2000 символов)");
      if (String(body.base64 || "").length > 933336)
        fail(400, "Скриншот до 700 КБ");
      const review = {
        id: id(),
        kind,
        case_id: c.id,
        actor,
        body: text,
        state: "PENDING",
        staff: "",
        explanation: "",
        new_kind: "",
        new_id: 0,
        hasImage: !!body.base64,
        image_name: body.imageName || "Скриншот",
        base64: body.base64,
        mime: body.base64 ? reviewImageMime(body.base64) : null,
        created: clock(),
      };
      state.reviewRequests.push(review);
      return { id: review.id };
    }
    const publicReviews = (kind, n) =>
      (state.reviewRequests || [])
        .filter((r) => r.kind === kind && r.case_id === Number(n))
        .map(({ actor, base64, mime, ...r }) => clone(r));
    function caseWorkflow(kind, c, action, method, body, headers) {
      const key = kind + ":" + c.id;
      state.replyTemplates ||= [
        {
          id: id(),
          owner: "*",
          purpose: "CLARIFY",
          name: "Уточнить время",
          text: "Укажите дату, примерное время и место ситуации.",
          revision: 0,
        },
        {
          id: id(),
          owner: "*",
          purpose: "VERDICT",
          name: "Недостаточно доказательств",
          text: "Для пересмотра решения недостаточно доказательств. Вы можете направить новые материалы.",
          revision: 0,
        },
      ];
      state.decisionPreviews ||= {};
      state.reviewParents ||= {};
      const snapshot = () =>
        JSON.stringify([
          c.status,
          currentWork(kind, c.id),
          kind === "appeal" ? getBan(c.banId) : null,
          state.caseVersions?.[key] || 0,
        ]);
      if (action === "workflow") {
        state.waiting ||= {};
        const w = currentWork(kind, c.id),
          last = (
            kind === "appeal" ? c.messages : state.discussion[key] || []
          ).at(-1),
          marker = last ? JSON.stringify(last) : "",
          old = state.waiting[key];
        let mode = !["PENDING"].includes(c.status)
          ? "NONE"
          : w.state === "WAITING"
            ? "PLAYER"
            : "STAFF";
        if (old && mode !== "NONE") {
          mode = old.mode === "NONE" ? mode : old.mode;
          if (marker && marker !== old.marker)
            mode = last.isStaff ? "PLAYER" : "STAFF";
          if (old.work !== w.state)
            mode = w.state === "WAITING" ? "PLAYER" : "STAFF";
        }
        state.waiting[key] = {
          mode,
          since: old && old.mode === mode ? old.since : clock(),
          marker,
          work: w.state,
        };
        const wait = state.waiting[key],
          deadline =
            mode === "NONE"
              ? 0
              : wait.since + (mode === "PLAYER" ? 2880 : 20) * 60;
        return {
          waiting: {
            ...wait,
            deadline,
            overdue: deadline > 0 && deadline <= clock(),
          },
          templates: state.replyTemplates.filter((t) =>
            ["*", viewer().username].includes(t.owner),
          ),
          reviews: publicReviews(kind, c.id),
          parent: state.reviewParents[key] || {},
        };
      }
      if (action === "decision-preview") {
        independentCase(kind, c);
        if (
          !["approve", "reject", "reduce"].includes(body.action) ||
          (kind === "report" && body.action === "reduce")
        )
          fail(400, "Неизвестное решение");
        if (!["PENDING","OPEN"].includes(c.status)) fail(409, "Дело закрыто");
        if (kind === "appeal" && body.action !== "reject")
          requirePermission("MANAGE_BANS");
        const why = reason(body.reason);
        const b = kind === "appeal" ? getBan(c.banId) : null;
        let end = 0;
        if (b?.source?.kind === "SECURITY" && body.action !== "reject")
          fail(400, "Ограничение снимается через раздел безопасности");
        if (body.action === "reduce") {
          if (
            b.status !== "ACTIVE" ||
            !(body.remainingSeconds > 0) ||
            body.remainingSeconds > 315360000
          )
            fail(400, "Неверный срок");
          end = clock() + body.remainingSeconds;
          if (b.expiresAt > 0 && end >= b.expiresAt)
            fail(400, "Новый срок должен быть короче");
        }
        const token = "preview-decision-" + id();
        const value = {
          key: token,
          kind,
          id: c.id,
          action: body.action,
          reason: why,
          staff: viewer().username,
          before: {
            target: c.playerName || c.targetName,
            expiry: b?.expiresAt,
          },
          targetExpiry: end,
          effect:
            !b || body.action === "reject"
              ? "Наказание не изменится"
              : body.action === "reduce"
                ? "Срок наказания будет сокращён"
                : "Блокировка будет снята",
          playerMessage: why,
          closesCase: true,
        };
        state.decisionPreviews[token] = {
          value: clone(value),
          actor: viewer().id,
          hash: snapshot(),
          state: "DRAFT",
          expires: clock() + 600,
        };
        return value;
      }
      if (action === "decision-confirm" || action === "decision-cancel") {
        const draft = state.decisionPreviews[body.key];
        if (
          !draft ||
          draft.actor !== viewer().id ||
          draft.value.id !== c.id ||
          draft.value.kind !== kind ||
          draft.expires < clock()
        )
          fail(403, "Предпросмотр недоступен");
        if (action === "decision-cancel") {
          if (draft.state === "DRAFT") draft.state = "CANCELLED";
          return {};
        }
        if (draft.state === "DONE") return draft.result;
        independentCase(kind, c);
        if (draft.state !== "DRAFT") fail(409, "Решение уже обработано");
        if (draft.hash !== snapshot())
          fail(409, "Дело или наказание изменились; обновите предпросмотр");
        if (kind === "appeal" && draft.value.action !== "reject")
          requirePermission("MANAGE_BANS");
        draft.state = "APPLYING";
        const a = draft.value.action,
          seconds = draft.value.targetExpiry - clock();
        const result = route(
          "POST",
          new URL(
            `/api/${kind === "appeal" ? "appeals" : "reports"}/${c.id}/${kind === "report" && a === "approve" ? "accept" : a}`,
            "https://preview.invalid",
          ),
          { verdictMessage: draft.value.reason, remainingSeconds: seconds },
          headers,
        );
        if (kind === "report")
          (state.discussion[key] ||= []).push({
            author: viewer().username,
            isStaff: true,
            body: draft.value.reason,
            createdAt: clock(),
          });
        draft.state = "DONE";
        draft.result = clone(result);
        return result;
      }
      if (action.startsWith("reply-template")) {
        if (body.shared) requirePermission("MANAGE_INTEGRATIONS");
        const owner = body.shared ? "*" : viewer().username,
          template = state.replyTemplates.find(
            (t) => t.id === Number(body.id) && t.owner === owner,
          );
        if (
          body.id &&
          (!template || template.revision !== Number(body.revision))
        )
          fail(409, "Шаблон изменён или недоступен");
        if (action.endsWith("delete")) {
          state.replyTemplates = state.replyTemplates.filter(
            (t) => t !== template,
          );
          return {};
        }
        if (
          !["CLARIFY", "VERDICT"].includes(body.purpose) ||
          !String(body.name || "").trim()
        )
          fail(400, "Заполните название и назначение");
        const values = {
          owner,
          purpose: body.purpose,
          name: body.name,
          text: reason(body.text),
        };
        if (template)
          Object.assign(template, values, { revision: template.revision + 1 });
        else state.replyTemplates.push({ id: id(), revision: 0, ...values });
        return {};
      }
      if (action === "review-image") {
        const proof = state.reviewRequests.find(
          (r) =>
            r.id === Number(body.imageId) &&
            r.kind === kind &&
            r.case_id === c.id,
        );
        if (!proof?.base64) fail(404, "Скриншот не найден");
        return { mime: proof.mime, base64: proof.base64 };
      }
      independentCase(kind, c);
      if (c.status === "PENDING") fail(409, "Исходное дело снова открыто");
      const review = (state.reviewRequests || []).find(
        (r) =>
          r.id === Number(body.requestId) &&
          r.kind === kind &&
          r.case_id === c.id,
      );
      if (!review || review.state !== "PENDING")
        fail(409, "Дополнение уже рассмотрено");
      const why = reason(body.reason);
      review.staff = viewer().username;
      review.explanation = why;
      if (action === "review-reject") {
        review.state = "REJECTED";
        return { state: "REJECTED" };
      }
      if (
        kind === "appeal" &&
        state.appeals.some(
          (a) =>
            a.banId === c.banId && ["PENDING", "DECIDING"].includes(a.status),
        )
      )
        fail(409, "Уже есть открытая апелляция");
      const child = {
        ...clone(c),
        id: id(),
        status: "PENDING",
        createdAt: clock(),
        reason: review.body,
        description: review.body,
        messages: [
          {
            id: id(),
            authorName: c.playerName || c.reporterName,
            isStaff: false,
            message: review.body,
            createdAt: clock(),
          },
        ],
        reputationDeducted: -1,
      };
      (kind === "appeal" ? state.appeals : state.reports).push(child);
      state.caseEvidence ||= {};
      const proof = {
        id: id(),
        author: "Автор обращения",
        type: "TEXT",
        value: review.body,
        visibility: "AUTHOR",
        createdAt: clock(),
      };
      state.caseEvidence[kind + ":" + child.id] = [proof];
      if (review.base64)
        state.caseEvidence[kind + ":" + child.id].push({
          ...proof,
          id: id(),
          type: "IMAGE",
          value: review.image_name,
          base64: review.base64,
          mime: review.mime,
        });
      review.state = "ACCEPTED";
      review.new_kind = kind;
      review.new_id = child.id;
      state.reviewParents[kind + ":" + child.id] = { kind, id: c.id };
      return { state: "ACCEPTED", kind, id: child.id };
    }
    const configGroups = {
      MANAGE_PANEL_SETTINGS: [
        "webEnabled",
        "webHost",
        "webPort",
        "webPublicUrl",
        "sessionLifetimeMinutes",
        "keepLogCount",
      ],
      MANAGE_SECURITY_SETTINGS: [
        "strictIp",
        "minPasswordLength",
        "loginMaxAttempts",
        "loginLockoutMinutes",
        "commandBlacklist",
        "corsAllowedOrigins",
      ],
      MANAGE_PREVIEW: [
        "previewEnabled",
        "previewCategoryId",
        "previewChannelId",
        "previewAllowedUserIds",
      ],
      MANAGE_INTEGRATIONS: [
        "discordPanelChannelId",
        "discordQueueChannelId",
        "discordSupervisorRoleIds",
        "discordStaffReminderMinutes",
        "discordStaffEscalationMinutes",
        "discordPlayerReminderMinutes",
        "discordReportsTransport",
        "discordReportsChannelId",
        "discordAppealsChannelId",
        "discordQuietEnabled",
        "discordQuietStartHour",
        "discordQuietEndHour",
        "discordQuietTimezone",
        "webhooksEnabled",
        "discordWebhookUrl",
        "clearDiscordWebhookUrl",
        "discordWebhookConfigured",
        "webhookNotifyNewIp",
        "webhookNotifyAllLogins",
        "webhookNotifyBruteForce",
        "webhookNotifyRegistration",
        "webhookNotifyCommands",
        "webhookNotifyDestructive",
      ],
      MANAGE_MAINTENANCE: ["maintenanceEnabled", "maintenanceMessage"],
    };
    const settingsPermission = (field) =>
      Object.keys(configGroups).find((key) =>
        configGroups[key].includes(field),
      );
    function configView() {
      const result = {};
      for (const [key, value] of Object.entries(state.config))
        if (
          !key.toLowerCase().includes('webhook') && settingsPermission(key) &&
          (has("VIEW_SERVER_SETTINGS") || has(settingsPermission(key))) &&
          key !== "discordWebhookUrl" &&
          key !== "clearDiscordWebhookUrl"
        )
          result[key] = clone(value);
      return result;
    }
    function configPatch(body) {
      if(Object.keys(body).some(key=>key.toLowerCase().includes("webhook")))fail(400,"Вебхуки удалены. Используйте бота.");
      const patch = {},
        ints = {
          webPort: [1, 65535],
          sessionLifetimeMinutes: [5, 43200],
          keepLogCount: [500, 50000],
          minPasswordLength: [12, 32],
          loginMaxAttempts: [1, 20],
          loginLockoutMinutes: [1, 1440],
          discordStaffReminderMinutes: [0, 43200],
          discordStaffEscalationMinutes: [0, 43200],
          discordPlayerReminderMinutes: [0, 43200],
          discordQuietStartHour: [0, 23],
          discordQuietEndHour: [0, 23],
        };
      for (const [key, value] of Object.entries(body)) {
        const permission = settingsPermission(key);
        if (!permission || key === "discordWebhookConfigured")
          fail(400, "Неизвестная настройка: " + key);
        requirePermission(permission);
        if (key === "discordWebhookUrl" && !value) continue;
        if (
          ints[key] &&
          (!Number.isInteger(value) ||
            value < ints[key][0] ||
            value > ints[key][1])
        )
          fail(400, "Некорректное значение «" + key + "»");
        if (key.endsWith("ChannelId") || key === "previewCategoryId") {
          if (
            typeof value !== "string" ||
            (value && !/^[0-9]{5,25}$/.test(value))
          )
            fail(400, "Нужен числовой Discord ID");
        }
        if (
          ["discordSupervisorRoleIds", "previewAllowedUserIds"].includes(key) &&
          (!Array.isArray(value) ||
            value.length > (key === "previewAllowedUserIds" ? 10 : 20) ||
            value.some((x) => typeof x !== "string" || !/[0-9]{5,25}/.test(x)))
        )
          fail(400, "Нужны Discord ID по одному на строку");
        if (key === "discordWebhookUrl") {
          let u;
          try {
            u = new URL(value);
          } catch {
            fail(400, "Нужен адрес Discord webhook");
          }
          if (
            u.protocol !== "https:" ||
            !["discord.com", "discordapp.com"].includes(u.hostname) ||
            !/^\/api\/webhooks\/[0-9]{5,25}\/[A-Za-z0-9._-]+$/.test(
              u.pathname,
            ) ||
            u.search ||
            u.hash ||
            u.username ||
            u.password
          )
            fail(400, "Нужен HTTPS-адрес Discord webhook");
        }
        patch[key] = clone(value);
      }
      if (patch.clearDiscordWebhookUrl) {
        if (patch.discordWebhookUrl)
          fail(400, "Нельзя одновременно заменить и удалить адрес вебхука");
        patch.discordWebhookUrl = "";
        patch.webhooksEnabled = false;
        patch.discordWebhookConfigured = false;
      }
      delete patch.clearDiscordWebhookUrl;
      const merged = {
        discordStaffReminderMinutes: 20,
        discordStaffEscalationMinutes: 60,
        ...state.config,
        ...patch,
      };
      for (const [a, b] of [
        ["previewCategoryId", "previewChannelId"],
        ["discordPanelChannelId", "discordQueueChannelId"],
        ...[
          "discordPanelChannelId",
          "discordQueueChannelId",
          "discordReportsChannelId",
          "discordAppealsChannelId",
        ].map((k) => ["previewChannelId", k]),
      ])
        if (merged[a] && merged[a] === merged[b])
          fail(
            400,
            "Категория, тестовый канал и рабочие каналы должны иметь разные ID",
          );
      if (
        merged.discordStaffReminderMinutes > 0 &&
        merged.discordStaffEscalationMinutes > 0 &&
        merged.discordStaffEscalationMinutes <
          merged.discordStaffReminderMinutes
      )
        fail(
          400,
          "Напоминание руководству не может быть раньше напоминания сотруднику",
        );
      const restart = Object.keys(patch).filter(
        (k) =>
          [
            "webEnabled",
            "webHost",
            "webPort",
            "webPublicUrl",
            "previewCategoryId",
            "previewChannelId",
            "previewAllowedUserIds",
            "discordPanelChannelId",
            "discordQueueChannelId",
            "discordSupervisorRoleIds",
          ].includes(k) &&
          JSON.stringify(patch[k]) !== JSON.stringify(state.config[k]),
      );
      Object.assign(state.config, patch);
      return { ...configView(), restartRequiredFields: restart };
    }
    function route(method, url, body, headers) {
      const p = url.pathname.replace(/^\/preview(?=\/api)/, ""),
        parts = p.split("/").filter(Boolean),
        n = parts[2],
        action = parts[3];
      if (p === "/api/content" || p.startsWith("/api/content/")) {
        const read=method==='GET';
        requirePermission(read?'VIEW_CONTENT':p.endsWith('/publish')?'PUBLISH_CONTENT':'MANAGE_CONTENT');
        state.content ||= {revision:'preview-1',catalogs:{contracts:{supply:{'display-name':'Заказ караула',description:'Добудьте 16 камня',difficulty:'EASY',type:'REPEATING',enabled:true,condition:{type:'MineMaterial',material:'STONE',count:16},rewards:{money:100}}},stories:{},achievements:{helper:{name:'Помощник караула',description:'Помогите караулу',category:'play',rarity:'COMMON',trigger:{type:'manual'}}},marks:{helper_mark:{display:'<gold>Помощник',rarity:'COMMON',cost:0,achievement:'helper',lore:['Награда за помощь']}},joinquit:{helper_style:{name:'Помощник',join:'<green><player> пришёл на помощь',quit:'<gray><player> ушёл в путь',achievement:'helper'}}},history:[],draft:{}};
        const c=state.content;
        const snapshot=()=>({revision:c.revision,catalogs:clone(c.catalogs),available:Object.fromEntries(Object.keys(c.catalogs).map(k=>[k,true])),links:[]});
        if(read&&['/api/content','/api/content/catalogs'].includes(p))return snapshot();
        if(read&&p.endsWith('/draft'))return c.draft;
        if(read&&p.endsWith('/history'))return c.history.map(({catalogs,...h})=>h);
        if(method==='POST'&&p.endsWith('/validate'))return {errors:[],links:[]};
        if(method==='POST'&&p.endsWith('/draft')){
          if(c.draft.draftVersion&&body.draftVersion!==c.draft.draftVersion)fail(409,'Черновик изменился');
          c.draft={...clone(body),draftVersion:'draft-'+id(),actor:viewer().username,savedAt:new Date(clock()*1000).toISOString(),errors:[]};return c.draft;
        }
        if(method==='POST'&&p.endsWith('/restore')){
          const old=c.history.find(h=>h.id===body.id);if(!old)fail(404,'Версия не найдена');
          if(c.draft.draftVersion&&body.draftVersion!==c.draft.draftVersion)fail(409,'Черновик изменился');
          c.draft={revision:c.revision,catalogs:clone(old.catalogs),draftVersion:'draft-'+id(),actor:viewer().username};return c.draft;
        }
        if(method==='POST'&&p.endsWith('/publish')){
          if(c.draft.draftVersion&&body.draftVersion!==c.draft.draftVersion)fail(409,'Черновик изменился');
          if(body.revision!==c.revision)fail(409,'Каталоги изменились');
          c.history.unshift({id:'preview-'+id(),createdAt:new Date(clock()*1000).toISOString(),actor:viewer().username,catalogs:clone(c.catalogs)});
          c.catalogs=clone(body.catalogs);c.revision='preview-'+id();c.draft={};return snapshot();
        }
        fail(404,'Неизвестный маршрут содержимого');
      }
      for (const b of state.bans)
        if (b.status === "ACTIVE" && b.expiresAt > 0 && b.expiresAt <= clock())
          b.status = "EXPIRED";
      if (p === "/api/auth/status")
        return {
          ownerExists: state.scenario !== "onboarding",
          initialSetupNeeded: state.scenario === "onboarding",
          previewEnabled: true,
          maintenance: state.config.maintenanceEnabled,
          maintenanceMessage: state.config.maintenanceMessage,
        };
      if (p === "/api/auth/check-username") {
        const username = url.searchParams.get("username") || "";
        if (!/^[A-Za-z0-9_]{3,24}$/.test(username))
          fail(400, "Неверный тестовый ник");
        if (
          state.admins.some(
            (a) => a.username.toLowerCase() === username.toLowerCase(),
          )
        )
          fail(409, "Ник уже занят");
        return { available: true, username, message: "Никнейм свободен" };
      }
      if (p === "/api/auth/login") {
        const a = state.admins.find(
          (a) => a.username === body.username && a.status === "ACTIVE",
        );
        if (!a || body.password !== "PreviewOnly!25")
          fail(401, "Тестовый пароль: PreviewOnly!25");
        state.pendingLogin = a.id;
        return {
          status: "NEED_2FA",
          username: a.username,
          challenge: "preview-challenge",
        };
      }
      if (p === "/api/auth/verify-2fa") {
        const a = state.admins.find(
          (a) => a.id === state.pendingLogin && a.username === body.username,
        );
        if (!a || body.challenge !== "preview-challenge") {
          throw Object.assign(new Error("Время подтверждения входа истекло. Введите пароль заново."), {
            status: 401,
            code: "CHALLENGE_EXPIRED",
          });
        }
        if (body.code !== "123456") {
          throw Object.assign(new Error("Неверный или истёкший код 2FA. Дождитесь обновления кода."), {
            status: 401,
            code: "INVALID_2FA_CODE",
          });
        }
        if (body.trustIp !== false) {
          a.trustedIps ||= [];
          if (!a.trustedIps.some((x) => x.ip === "192.0.2.1")) {
            a.trustedIps.push({ id: id(), ip: "192.0.2.1", label: "", createdAt: clock(), lastUsedAt: clock() });
          }
        }
        state.viewer = a.id;
        state.pendingLogin = null;
        return {
          token: "preview-session-" + a.id,
          status: "SUCCESS",
          permissions: state.roles.find((r) => r.id === a.roleId).permissions,
        };
      }
      if (p === "/api/auth/logout") {
        state.viewer = null;
        return {};
      }
      if (
        p === "/api/auth/prepare-setup-owner" ||
        p === "/api/auth/validate-invite"
      )
        return {
          valid: true,
          username: body.username || "NewModerator",
          roleName: "Модератор",
          secret: "JBSWY3DPEHPK3PXP",
          totpSecret: "JBSWY3DPEHPK3PXP",
          otpUrl:
            "otpauth://totp/Preview?secret=JBSWY3DPEHPK3PXP&issuer=Preview",
        };
      if (p === "/api/auth/setup-owner" || p === "/api/auth/register") {
        if (body.totpCode !== "123456")
          fail(400, "Введите тестовый код 123456");
        const a = {
          id: id(),
          username: body.username || "NewModerator",
          roleId: p.endsWith("setup-owner") ? 1 : 2,
          status: "ACTIVE",
          totpEnabled: true,
          uiPreferences: {},
        };
        state.admins.push(a);
        state.viewer = a.id;
        state.scenario = "default";
        return {
          token: "preview-session-" + a.id,
          status: "ACTIVE",
          backupCodes: ["PREV-0001", "PREV-0002"],
        };
      }
      if (parts[1] === "portal") {
        state.portalSessions ||= {};
        if (n === "exchange" && method === "POST") {
          if (!body.code || body.code !== state.portalOneTimeCode)
            fail(401, "Ссылка использована или истекла");
          state.portalOneTimeCode = null;
          const token = "preview-player-" + id();
          state.portalSessions[token] = true;
          return { token };
        }
        const token =
          headers["x-player-session"] || headers["X-Player-Session"];
        if (!state.portalSessions[token])
          fail(401, "Откройте тестовую одноразовую ссылку");
        if (n === "logout") {
          delete state.portalSessions[token];
          return {};
        }
        if (n === "cases")
          return state.appeals.map((a) => ({
            kind: "appeal",
            id: a.id,
            player: a.playerName,
            status: a.status,
            reason: a.reason,
            verified: a.accountVerified,
          }));
        if (!["appeal", "report"].includes(n))
          fail(404, "Обращение не найдено");
        const c = n === "appeal" ? getAppeal(action) : getReport(action),
          key = n + ":" + c.id;
        if (method === "POST" && parts[4] === "review")
          return requestReview(n, c, "portal", body);
        if (method === "GET")
          return {
            reviews: publicReviews(n, c.id),
            messages: n === "appeal" ? c.messages : state.discussion[key] || [],
            evidence: (state.caseEvidence?.[key] || [])
              .filter((e) => e.visibility === "AUTHOR")
              .map(({ base64, ...e }) => e),
          };
        if (c.status !== "PENDING") fail(409, "Обращение закрыто");
        const message = {
          id: id(),
          authorName: c.playerName || c.reporterName,
          isStaff: false,
          message: reason(body.text),
          createdAt: clock(),
        };
        if (n === "appeal") c.messages.push(message);
        else (state.discussion[key] ||= []).push(message);
        return {};
      }
      if (p === "/api/appeals" && method === "POST") return createAppeal(body);
      if (parts[1] === "appeals" && n) {
        const a = getAppeal(n);
        if (method === "GET") {
          if (!author(a, headers)) requirePermission("VIEW_APPEALS");
          return publicAppeal(a);
        }
        if (action === "review") {
          if (!author(a, headers)) fail(403, "Нужна ссылка автора");
          return requestReview("appeal", a, "author", body);
        }
        if (action === "reply") {
          if (a.status !== "PENDING") fail(409, "Апелляция закрыта");
          if (!author(a, headers)) requirePermission("MANAGE_APPEALS");
          const m = {
            id: id(),
            authorName: author(a, headers) ? a.playerName : viewer().username,
            isStaff: !author(a, headers),
            message: reason(body.message),
            createdAt: clock(),
          };
          a.messages.push(m);
          queue("reply:" + a.id + ":" + m.id, m.message);
          return m;
        }
        requirePermission("MANAGE_APPEALS");
        if (a.status !== "PENDING") fail(409, "Решение уже принято");
        const text = reason(body.verdictMessage),
          b = getBan(a.banId);
        if (action === "approve") {
          b.status = "UNBANNED";
          a.status = "APPROVED";
        } else if (action === "reject") a.status = "REJECTED";
        else if (action === "reduce") {
          requirePermission("MANAGE_BANS");
          const remaining = Number(body.remainingSeconds);
          if (
            !Number.isInteger(remaining) ||
            remaining < 60 ||
            (b.expiresAt > 0 && clock() + remaining >= b.expiresAt)
          )
            fail(
              400,
              "Новый срок должен быть меньше текущего и не меньше минуты",
            );
          b.expiresAt = clock() + remaining;
          a.status = "REDUCED";
        } else fail(404, "Неизвестное решение");
        a.messages.push({
          id: id(),
          authorName: viewer().username,
          isStaff: true,
          message: text,
          createdAt: clock(),
        });
        queue("finish:" + a.id, text);
        audit("Решение по апелляции №" + a.id + ": " + a.status);
        return { status: a.status, message: text };
      }
      requirePermission();
      if (p === "/api/me") return { ...me(), currentIp: "192.0.2.1", trustedIpsCount: (viewer().trustedIps || []).length };
      if (p === "/api/me/trusted-ips" || p.startsWith("/api/me/trusted-ips/")) {
        viewer().trustedIps ||= [];
        if (method === "GET") {
          return { currentIp: "192.0.2.1", items: clone(viewer().trustedIps), maxCount: 20 };
        }
        if (method === "POST") {
          const ip = String(body.ip || "192.0.2.1").trim();
          const label = String(body.label || "").trim();
          const existing = viewer().trustedIps.find((x) => x.ip === ip);
          if (existing) {
            if (label) existing.label = label;
            existing.lastUsedAt = clock();
          } else {
            viewer().trustedIps.unshift({ id: id(), ip, label, createdAt: clock(), lastUsedAt: clock() });
          }
          return { currentIp: "192.0.2.1", items: clone(viewer().trustedIps), message: "IP добавлен в список доверенных" };
        }
        if (method === "DELETE") {
          const targetId = Number(parts[4]);
          if (parts[4]) viewer().trustedIps = viewer().trustedIps.filter((x) => x.id !== targetId);
          else viewer().trustedIps = [];
          return { currentIp: "192.0.2.1", items: clone(viewer().trustedIps), message: "Доверенный IP удалён" };
        }
      }
      if (p === "/api/me/preferences") {
        viewer().uiPreferences =
          typeof body.uiPreferences === "string"
            ? JSON.parse(body.uiPreferences)
            : body.uiPreferences;
        return {};
      }
      if (p === "/api/me/shift" || p === "/api/staff/shifts")
        fail(410, "Механика смен удалена");
      if (p === "/api/me/sessions")
        return [
          {
            tokenPrefix: "preview",
            ip: "192.0.2.1",
            userAgent: "Превью",
            createdAt: clock(),
            lastUsedAt: clock(),
            current: true,
          },
        ];
      if (p === "/api/me/sessions/other/terminate")
        return { message: "Тестовые сессии завершены" };
      if (p === "/api/me/backup-codes/regenerate")
        return { backupCodes: ["PREV-0003", "PREV-0004"] };
      if (p === "/api/me/password") {
        if (body.oldPassword !== "PreviewOnly!25" || body.totpCode !== "123456")
          fail(400, "Тестовый пароль и 2FA неверны");
        return {
          message:
            "Проверка смены пароля выполнена. Демопароль остаётся прежним",
        };
      }
      if (p === "/api/core") {
        requirePermission("VIEW_CORE");
        return {
          name: "Soulshale-Paper-compatible", soulshale: true, version: "26.4.1 · ПРЕВЬЮ", minecraft: "26.4.1",
          java: "25.0.1", uptime: 86400, tps: 20, mspt: 8.4, usedMb: 512, maxMb: 4096,
          config: { present: true, text: '# Пример настроек\nview-distance = 10\nsimulation-distance = 8\n\n[network]\nbind = "0.0.0.0:25565"\n\n[velocity]\nsecret = "***"\n' },
        };
      }
      if (p === "/api/stats") {
        requirePermission("VIEW_STATS");
        return {
          tps: [20, 20, 20],
          mspt: 8,
          memory: {
            usedMb: 512,
            totalMb: 1024,
            maxMb: 2048,
            freeMb: 512,
            percent: 25,
          },
          players: clone(state.players.filter((p) => p.online)),
          onlinePlayers: state.players.filter((p) => p.online).length,
          maxPlayers: 100,
          serverVersion: "Paper 26.3 · ПРЕВЬЮ",
          uptime: 3600,
        };
      }
      if (parts[1] === "work-summary") {
        requirePermission("VIEW_STATS");
        const mine=url.searchParams.get("scope")!=="all", actor=viewer().username;
        const bucket=url.searchParams.get("bucket")||"",offset=Math.max(0,Number(url.searchParams.get("offset"))||0),cards=[];
        function add(id,title,description,items,destination="case",extra={}) {
          if(!items.length&&id!==bucket)return;
          const skip=id===bucket?offset:0,size=id===bucket?20:5;
          cards.push({id,title,description,count:items.length,items:items.slice(skip,skip+size),nextOffset:skip+size<items.length?skip+size:-1,destination,...extra});
        }
        const cases=[];
        for(const [kind,source,permission] of [["report",state.reports,"VIEW_REPORTS"],["appeal",state.appeals,"VIEW_APPEALS"]]) {
          if(!has(permission))continue;
          for(const item of source.filter(item=>item.status==="PENDING")) {
            const work=currentWork(kind,item.id),wait=state.waiting?.[kind+":"+item.id];
            if(work.state==="CLOSED")continue;
            cases.push({id:item.id,kind,name:item.targetName||item.playerName,assignee:work.assignee||"",mode:wait?.mode||(work.state==="WAITING"?"PLAYER":"STAFF"),since:wait?.since||item.createdAt});
          }
        }
        const scoped=cases.filter(item=>!mine||item.assignee===actor);
        add("unassigned","Взять обращения","Дела без ответственного",cases.filter(item=>!item.assignee));
        add("reply","Ответить игрокам","Ожидается ответ сотрудника",scoped.filter(item=>item.assignee&&item.mode==="STAFF"));
        add("overdue","Проверить сроки","Превышен срок ожидания",scoped.filter(item=>item.since+(item.mode==="PLAYER"?2880:20)*60<=clock()));
        add("waiting","Ожидаем игрока","Требуется уточнение от игрока",scoped.filter(item=>item.mode==="PLAYER"));
        if(has("VIEW_BANS")&&has("MANAGE_BANS")) {
          const items=state.bans.filter(b=>b.status==="DRAFT"&&b.pendingDeadline>clock()&&(!mine||b.creatorName===actor)).sort((a,b)=>a.pendingDeadline-b.pendingDeadline).map(b=>({id:b.id,name:b.targetName,deadline:b.pendingDeadline}));
          add("pending","Оформить баны","До снятия ближайшего предварительного бана",items,"restrictions",items.length?{deadline:items[0].deadline}:{});
        }
        return {scope:mine?"mine":"all",serverTime:clock(),cards};
      }
      if (parts[1] === "players") {
        requirePermission("VIEW_PLAYERS");
        if (!n || ["all", "search"].includes(n))
          return clone(
            state.players.filter((p) =>
              p.name
                .toLowerCase()
                .includes((url.searchParams.get("q") || "").toLowerCase()),
            ),
          );
        const pl = player(decodeURIComponent(n));
        if (action === "inventory") {
          requirePermission("VIEW_PLAYER_INVENTORY");
          return {
            storage: clone(pl.inventory),
            armor: {},
            offhand: { empty: true },
            enderchest: [],
            health: pl.health,
            maxHealth: 20,
            foodLevel: 20,
            level: 16,
            gameMode: pl.gameMode,
          };
        }
        if (action === "confiscated") {
          requirePermission("RESTORE_ITEMS");
          return clone(state.evidence.filter((e) => e.owner === pl.name));
        }
        if (action === "notes") {
          if (method === "GET") return clone(pl.notes);
          requirePermission("MANAGE_PLAYERS");
          if (method === "DELETE")
            pl.notes = pl.notes.filter((x) => x.id !== Number(parts[4]));
          else
            pl.notes.push({
              id: id(),
              author: viewer().username,
              note: reason(body.note),
              createdAt: clock(),
            });
          return {};
        }
        if (action === "chat")
          return [
            {
              playerName: pl.name,
              message: "Тестовое сообщение",
              createdAt: clock(),
            },
          ];
        if (action === "behavior") {
          pl.behavior ||= {
            available: true,
            politenessPoints: 3500,
            politenessLevel: 3,
            politenessLevelName: "Нейтральный",
            playstylePoints: 4000,
            playstyleLevel: 4,
            playstyleLevelName: "Миролюбивый",
            maxPoints: 7000,
            history: [],
          };
          if (method === "GET") {
            return {
              name: pl.name,
              uuid: pl.uuid,
              behavior: clone({ ...pl.behavior, history: undefined }),
              history: clone(pl.behavior.history || []),
            };
          }
          requirePermission("MANAGE_BEHAVIOR");
          const act = String(body.action || "").toLowerCase();
          const scale = String(body.scale || "politeness").toLowerCase();
          const amt = Number(body.amount || 0);
          const key = scale === "playstyle" ? "playstylePoints" : "politenessPoints";
          const lvlKey = scale === "playstyle" ? "playstyleLevel" : "politenessLevel";
          if (act === "unmute") {
            pl.behavior.politenessPoints = 3500;
            pl.behavior.politenessLevel = 3;
            pl.behavior.history.unshift({ id: id(), action: "ADMIN_ADJUSTMENT", timestamp: clock(), giverName: viewer().username, details: "Снятие авто-мута" });
          } else if (act === "set") {
            pl.behavior[key] = Math.max(0, Math.min(7000, amt));
            pl.behavior[lvlKey] = Math.min(6, Math.floor(pl.behavior[key] / 1000));
            pl.behavior.history.unshift({ id: id(), action: "ADMIN_ADJUSTMENT", timestamp: clock(), giverName: viewer().username, details: `${scale} = ${pl.behavior[key]}` });
          } else {
            const delta = act === "remove" ? -Math.abs(amt) : Math.abs(amt);
            pl.behavior[key] = Math.max(0, Math.min(7000, pl.behavior[key] + delta));
            pl.behavior[lvlKey] = Math.min(6, Math.floor(pl.behavior[key] / 1000));
            pl.behavior.history.unshift({ id: id(), action: "ADMIN_ADJUSTMENT", timestamp: clock(), giverName: viewer().username, details: `${delta >= 0 ? "+" : ""}${delta} ${scale}` });
          }
          audit("Порядочность " + pl.name + ": " + act);
          return {
            message: "Порядочность игрока обновлена",
            behavior: clone({ ...pl.behavior, history: undefined }),
            history: clone(pl.behavior.history || []),
          };
        }
        if (action === "alts") {
          requirePermission("VIEW_PLAYER_IP");
          return {
            primaryIp: pl.ip,
            alts: [],
            sharedIps: [],
            directAlts: [],
            subnetAlts: [],
          };
        }
        if (action === "action") {
          const needed =
            {
              remove_item: "CONFISCATE_ITEMS",
              clear_inventory: "CONFISCATE_ITEMS",
              restore_item: "RESTORE_ITEMS",
              freeze: "FREEZE_PLAYERS",
              unfreeze: "FREEZE_PLAYERS",
              kick: "KICK_PLAYERS",
              kill: "KILL_PLAYERS",
              gamemode: "CHANGE_GAMEMODE",
              teleport_spawn: "TELEPORT_PLAYERS",
            }[body.action] || "MANAGE_PLAYERS";
          requirePermission(needed);
          if (!pl.online) fail(409, "Тестовый игрок не в сети");
          if (body.action === "remove_item") {
            const item = pl.inventory.find((i) => i.slot === Number(body.slot));
            if (!item || item.fingerprint !== body.fingerprint)
              fail(409, "Снимок предмета устарел");
            reason(body.reason);
            state.evidence.push({
              ...clone(item),
              id: String(id()),
              owner: pl.name,
              actor: viewer().username,
              reason: body.reason,
              state: "HELD",
              createdAt: clock(),
            });
            pl.inventory = pl.inventory.filter((i) => i !== item);
          } else if (body.action === "restore_item") {
            const e = state.evidence.find(
              (e) =>
                e.id === body.id && e.owner === pl.name && e.state === "HELD",
            );
            if (!e) fail(409, "Предмет уже возвращён");
            pl.inventory.push({
              ...clone(e),
              slot: pl.inventory.length,
              fingerprint: "preview-restored-" + id(),
            });
            e.state = "RETURNED";
            e.returnedBy = viewer().username;
          } else if (body.action === "clear_inventory") {
            for (const item of pl.inventory)
              state.evidence.push({
                ...clone(item),
                id: String(id()),
                owner: pl.name,
                actor: viewer().username,
                reason: "Очистка в превью",
                state: "HELD",
                createdAt: clock(),
              });
            pl.inventory = [];
          } else if (body.action === "freeze" || body.action === "unfreeze")
            pl.isFrozen = body.action === "freeze";
          else if (body.action === "kick") pl.online = pl.isOnline = false;
          else if (body.action === "heal") {
            pl.health = 20;
            pl.foodLevel = 20;
          } else if (body.action === "feed") pl.foodLevel = 20;
          else if (body.action === "kill") pl.health = 0;
          else if (body.action === "gamemode")
            pl.gameMode = String(
              body.gameMode || body.mode || "SURVIVAL",
            ).toUpperCase();
          else if (body.action === "vanish") pl.vanished = !pl.vanished;
          else if (!["teleport_spawn", "message", "mute"].includes(body.action))
            fail(501, "Неизвестное действие превью");
          audit("Действие " + body.action + " над " + pl.name);
          return { message: "Тестовое действие выполнено" };
        }
        const profile = {
          ...clone(pl),
          isBanned: state.bans.some(
            (b) => b.targetName === pl.name && b.status === "ACTIVE",
          ),
          bans: clone(state.bans.filter((b) => b.targetName === pl.name)),
          activeBans: [],
          trustScore: 75,
          trustGrade: "B",
          trustDescription: "Тестовый показатель доверия",
          trustColor: "#60a5fa",
          behavior: clone({ ...(pl.behavior || { available: true, politenessPoints: 3500, politenessLevel: 3, playstylePoints: 4000, playstyleLevel: 4, maxPoints: 7000 }), history: undefined }),
          staffNotes: clone(pl.notes),
          stats: { deaths: 4, kills: 2, blocksBroken: 320 },
          loveAuth: {
            available: true,
            isRegistered: true,
            isLocked: pl.authLocked,
          },
          vesuvio: { available: true, vl: 0, risk: 10, trust: 90 },
        };
        if (!has("VIEW_PLAYER_IP")) delete profile.ip;
        return profile;
      }
      if(parts[1]==='moderation') {
        state.restrictions ||= [];
        state.restrictionHistory ||= [];
        for(const b of state.bans)if(b.status==='DRAFT'&&b.pendingDeadline<=clock())b.status='EXPIRED';
        for(const r of state.restrictions)if(r.expires>=0&&r.expires<=clock())state.restrictionHistory.push({...r,id:id(),action:'REMOVED',reason:'Истёк срок',actor:'Система',at:clock()});
        state.restrictions=state.restrictions.filter(r=>r.expires<0||r.expires>clock());
        const canView = r => has(r.kind==='MUTE'?'MANAGE_MUTES':'FREEZE_PLAYERS');
        if(method==='GET') {
          if(!['VIEW_BANS','MANAGE_BANS','MANAGE_MUTES','FREEZE_PLAYERS','KICK_PLAYERS'].some(has))fail(403,'Нет права просмотра ограничений');
          if(n==='history') {
            const search=(url.searchParams.get('search')||'').toLowerCase(), offset=Math.max(0,Number(url.searchParams.get('offset'))||0);
            const list=state.restrictionHistory.filter(r=>canView(r)&&[r.name,r.actor,r.reason].some(v=>String(v||'').toLowerCase().includes(search))).sort((a,b)=>b.at-a.at||b.id-a.id);
            return {items:clone(list.slice(offset,offset+25)),total:list.length,nextOffset:offset+25<list.length?offset+25:-1};
          }
          return {pending:has('VIEW_BANS')||has('MANAGE_BANS')?state.bans.filter(b=>b.status==='DRAFT'&&b.pendingDeadline).map(b=>({id:b.id,name:b.targetName,actor:b.creatorName,createdAt:b.createdAt,deadline:b.pendingDeadline})):[],restrictions:clone(state.restrictions.filter(canView)),serverTime:clock()};
        }
        const permissions={ban:'MANAGE_BANS',unban:'MANAGE_BANS','cancel-ban':'MANAGE_BANS',mute:'MANAGE_MUTES',unmute:'MANAGE_MUTES',freeze:'FREEZE_PLAYERS',unfreeze:'FREEZE_PLAYERS',kick:'KICK_PLAYERS'};
        if(!permissions[body.action])fail(400,'Неизвестное действие');requirePermission(permissions[body.action]);
        if(body.action==='cancel-ban') {
          if((body.reason||'').trim().length<5)fail(400,'Объясните отмену');
          const pending=state.bans.find(b=>b.id===Number(body.id)&&b.status==='DRAFT');
          if(!pending)fail(409,'Оформление уже завершено или отменено');
          pending.status='CANCELLED';return {message:'Оформление отменено'};
        }
        const target=player(body.player);
        if(body.action==='ban') {
          let pending=state.bans.find(b=>b.status==='DRAFT'&&b.targetName.toLowerCase()===target.name.toLowerCase());
          if(!pending){pending={id:id(),targetName:target.name,targetUuid:target.uuid,creatorName:viewer().username,createdAt:clock(),pendingDeadline:clock()+300,status:'DRAFT',ruleReason:'Ожидает оформления',expiresAt:-1};state.bans.push(pending);}
          return {id:pending.id,deadline:pending.pendingDeadline};
        }
        if(!body.reason?.trim())fail(400,'Укажите причину');
        if(body.action==='mute'||body.action==='freeze') {
          const kind=body.action==='mute'?'MUTE':'FREEZE';let seconds=1800;
          if(kind==='MUTE') {
            if(['permanent','навсегда','бессрочно'].includes(body.duration))seconds=-1;
            else {const match=/^([1-9][0-9]{0,8})([smhdw])$/.exec(body.duration||'');if(!match)fail(400,'Укажите срок');seconds=Number(match[1])*({s:1,m:60,h:3600,d:86400,w:604800}[match[2]]);if(seconds>315360000)fail(400,'Недопустимый срок');}
          }
          state.restrictions=state.restrictions.filter(r=>r.uuid!==target.uuid||r.kind!==kind);
          const restriction={kind,uuid:target.uuid,name:target.name,reason:body.reason,actor:viewer().username,created:clock(),expires:seconds<0?-1:clock()+seconds,revision:String(id())};
          state.restrictions.push(restriction);
          state.restrictionHistory.push({...restriction,id:id(),at:clock(),action:'APPLIED'});
        }else if(body.action==='unmute'||body.action==='unfreeze') {
          const kind=body.action==='unmute'?'MUTE':'FREEZE';
          const current=state.restrictions.find(r=>r.uuid===target.uuid&&r.kind===kind);
          if(!current)fail(409,'Ограничение уже снято');
          if(body.expectedRevision&&current.revision!==body.expectedRevision)fail(409,'Ограничение изменилось. Обновите список.');
          state.restrictions=state.restrictions.filter(r=>r!==current);
          state.restrictionHistory.push({...current,id:id(),action:'REMOVED',at:clock(),actor:viewer().username,reason:body.reason});
        }else if(body.action==='unban')for(const ban of state.bans)if(ban.targetName===target.name&&['DRAFT','ACTIVE'].includes(ban.status))ban.status='UNBANNED';
        else target.online=false;
        return {message:'Тестовое действие выполнено'};
      }
      if(parts[1]==="support"&&method==="GET"){
        requirePermission("VIEW_REPORTS");
        const entries=state.support||[];
        if(n){const item=entries.find(item=>item.id===Number(n));if(!item)fail(404,"Обращение не найдено");return clone(item);}
        const offset=Math.max(0,Number(url.searchParams.get("offset"))||0);
        return {items:clone(entries.slice(offset,offset+20)),total:entries.length,open:entries.filter(item=>item.status==="OPEN").length,pageSize:20,offset};
      }
      if (p === "/api/archive") {
        const kind = method === "GET" ? url.searchParams.get("kind") : body.kind;
        const scope = { report: "REPORTS", appeal: "APPEALS", support: "APPEALS" }[kind];
        if (!scope) fail(400, "Неизвестный раздел архива");
        requirePermission((method === "GET" ? "VIEW_" : "MANAGE_") + scope);
        state.archive ||= { report: [], appeal: [], support: [] };
        if (method === "GET") return clone(state.archive[kind]);
        const id = Number(body.id);
        state.archive[kind] = state.archive[kind].filter((item) => item !== id);
        if (body.archived) state.archive[kind].push(id);
        return { success: true };
      }
      if (parts[1] === "bans") {
        requirePermission(method === "GET" ? "VIEW_BANS" : "MANAGE_BANS");
        if (method === "DELETE" && n) {
          const doomed = state.bans.find((item) => String(item.id) === String(n));
          if (!doomed || doomed.status === "ACTIVE") fail(409, "Удалить можно только закрытую блокировку");
          state.bans = state.bans.filter((item) => item !== doomed);
          return { success: true };
        }
        if(n==='list'&&method==='GET'){
          const status=url.searchParams.get('status')||'ACTIVE',q=(url.searchParams.get('search')||'').toLowerCase(),actor=(url.searchParams.get('actor')||'').toLowerCase();
          const offset=Math.max(0,Number(url.searchParams.get('offset'))||0),from=Number(url.searchParams.get('from'))||0,to=Number(url.searchParams.get('to'))||Infinity;
          const list=state.bans.filter(row=>(status==='ALL'||row.status===status)&&[row.targetName,row.ruleReason].some(v=>String(v||'').toLowerCase().includes(q))&&String(row.creatorName||'').toLowerCase().includes(actor)&&row.createdAt>=from&&row.createdAt<=to);
          return {items:clone(list.slice(offset,offset+25)),total:list.length,pageSize:25,offset};
        }
        if(n==='archive'&&method==='GET')return {files:[],retentionDays:90};
        if (n === "reasons")
          return [
            {
              id: "cheats",
              name: "Читы",
              category: "Честная игра",
              require_comment: false,
            },
            {
              id: "rules",
              name: "Нарушение правил",
              category: "Правила",
              require_comment: false,
            },
            {
              id: "insult",
              name: "Оскорбления",
              category: "Общение",
              require_comment: true,
            },
          ];
        if (n === "appeal-templates")
          return [
            {
              id: 1,
              title: "Разъяснение решения",
              name: "Разъяснение решения",
              body: "Причина: {reason}",
              text: "Причина: {reason}",
            },
          ];
        if (n === "context") {
          const list = state.bans.filter(b => b.targetName.toLowerCase() === (url.searchParams.get("target") || "").toLowerCase());
          return {total:list.length, active:list.filter(b => b.status === "ACTIVE" && (b.expiresAt < 0 || b.expiresAt > clock())).length};
        }
        if (n === "archive") return { files: [] };
        if (!n || n === "all")
          return method === "GET" ? clone(state.bans) : createBan(body);
        const b = getBan(n);
        if (method === "GET")
          return {
            ...clone(b),
            revision: b.revision || 0,
            history: b.history || [],
          };
        if (action === "correct") {
          if (b.status !== "ACTIVE") fail(409, "Блокировка уже закрыта");
          if (Number(body.revision) !== (b.revision || 0))
            fail(409, "Блокировка изменена; черновик сохранён");
          const why = reason(body.explanation),
            before = JSON.stringify({
              ruleReason: b.ruleReason,
              expiresAt: b.expiresAt,
              description: b.description,
            });
          b.ruleReason = reason(body.ruleReason);
          b.description = body.description || "";
          const seconds = Number(body.remainingSeconds);
          if (seconds !== -1 && (!Number.isInteger(seconds) || seconds < 60))
            fail(400, "Неверный срок");
          b.expiresAt = seconds < 0 ? -1 : clock() + seconds;
          b.durationSeconds = seconds;
          b.revision = (b.revision || 0) + 1;
          (b.history ||= []).push({
            id: id(),
            actor: viewer().username,
            explanation: why,
            before,
            after: JSON.stringify({
              ruleReason: b.ruleReason,
              expiresAt: b.expiresAt,
              description: b.description,
            }),
            state: "APPLIED",
            createdAt: clock(),
          });
          return clone(b);
        }
        if (action === "unban") {
          if (b.status !== "ACTIVE") fail(409, "Блокировка уже снята");
          b.status = "UNBANNED";
          audit("Снят тестовый бан №" + b.id);
          return {};
        }
        if (action === "attach-report") {
          b.linkedReportId = Number(body.reportId);
          return {};
        }
        if (method === "DELETE") {
          state.bans = state.bans.filter((x) => x !== b);
          return {};
        }
      }
      if (p === "/api/appeals") {
        requirePermission("VIEW_APPEALS");
        const filter = url.searchParams.get("status");
        return {
          appeals: state.appeals
            .filter((a) => !filter || a.status === filter)
            .map(publicAppeal),
          total: state.appeals.length,
        };
      }
      if(p==='/api/search'){
        const q=(url.searchParams.get('q')||'').toLowerCase(),items=[];
        const match=(...values)=>values.some(v=>String(v||'').toLowerCase().includes(q));
        if(has('VIEW_PLAYERS'))for(const v of state.players.filter(v=>match(v.name)).slice(0,6))items.push({kind:'player',id:0,name:v.name,summary:'Досье игрока'});
        if(has('VIEW_BANS'))for(const v of state.bans.filter(v=>match(v.targetName,v.ruleReason)).slice(0,5))items.push({kind:'ban',id:v.id,name:v.targetName,summary:v.ruleReason});
        for(const[kind,list,permission]of [['report',state.reports,'VIEW_REPORTS'],['appeal',state.appeals,'VIEW_APPEALS'],['support',state.support||[],'VIEW_REPORTS']])if(has(permission))for(const v of list.filter(v=>match(v.targetName,v.playerName,v.nick,v.reason,v.body,v.description)).slice(0,5))items.push({kind,id:v.id,name:v.targetName||v.playerName||v.nick,summary:v.reason||v.body||v.description||''});
        return {items};
      }
      if (parts[1] === "reports") {
        requirePermission(method === "GET" ? "VIEW_REPORTS" : "MANAGE_REPORTS");
        if (!n) {
          const filter = url.searchParams.get("status"), target = url.searchParams.get("target");
          const search = (url.searchParams.get("search") || "").toLowerCase();
          const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
          const limit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit")) || 50));
          return {
            reports: clone(state.reports.filter(r => (!filter || r.status === filter)
              && (!target || r.targetName.toLowerCase() === target.toLowerCase())
              && (!search || [r.targetName,r.reporterName,r.description,...(r.reasons || [])].join(" ").toLowerCase().includes(search)))
              .slice(offset, offset + limit)),
            stats: {
              pending: state.reports.filter((r) => r.status === "PENDING")
                .length,
              total: state.reports.length,
              accepted: state.reports.filter((r) => r.status === "ACCEPTED")
                .length,
              rejected: state.reports.filter((r) => r.status === "REJECTED")
                .length,
            },
          };
        }
        const r = getReport(n);
        if (method === "GET")
          return {
            report: clone(r),
            chatLogs: [
              {
                playerName: r.targetName,
                message: "Синтетический контекст сообщения",
                createdAt: r.createdAt,
              },
            ],
            targetActiveReportsCount: 1,
            targetSuspicious: false,
          };
        if (method === "DELETE") {
          state.reports = state.reports.filter((x) => x !== r);
          return { success: true };
        }
        if (r.status !== "PENDING") fail(409, "Жалоба уже рассмотрена");
        if (["accept", "reject"].includes(action)) {
          r.status = action === "accept" ? "ACCEPTED" : "REJECTED";
          r.resolvedBy = viewer().username;
          r.resolvedAt = clock();
        } else fail(404, "Неизвестное действие жалобы");
        audit("Рассмотрена жалоба №" + r.id);
        return {};
      }
      if(parts[1]==="cases"&&n==="assignments"){
        const kind=url.searchParams.get("kind");
        requirePermission(kind==="appeal"?"VIEW_APPEALS":"VIEW_REPORTS");
        const result={};for(const id of (url.searchParams.get("ids")||"").split(",")){
          const key=kind+":"+id;if(state.work[key])result[key]=clone(state.work[key]);
        }return result;
      }
      if (parts[1] === "cases") {
        if (n === "deliveries") {
          requirePermission("MANAGE_API");
          if (method === "GET") return clone(state.deliveries).reverse();
          const d = state.deliveries.find((d) => d.id === Number(action));
          if (!d || d.state !== "FAILED")
            fail(409, "Повтор доступен только для неудачной доставки");
          d.state = "PENDING";
          d.attempts = 0;
          return {};
        }
        if (n === "templates") {
          requirePermission("MANAGE_API");
          const tokens = {
            ban: ["player", "reason", "id", "source", "duration", "expiry"],
            report: [
              "player",
              "id",
              "reporter",
              "reason",
              "assignee",
              "status",
            ],
            appeal: ["id", "player", "reason", "ban"],
            clarification: ["id", "text", "actor"],
          };
          if (method === "GET")
            return { templates: clone(state.templates), tokens };
          if (!tokens[body.kind]) fail(400, "Неизвестный шаблон");
          for (const match of String(body.text).matchAll(/\{([A-Za-z]+)}/g))
            if (!tokens[body.kind].includes(match[1]))
              fail(400, "Неизвестное поле");
          if (action === "save") state.templates[body.kind] = body.text;
          return {
            preview: String(body.text).replace(
              /\{([A-Za-z]+)}/g,
              (_, token) =>
                ({
                  player: "Ada123",
                  id: "12",
                  reason: "Пример причины",
                  source: "Сотрудник",
                  text: "Подробнее о событии",
                  actor: "PreviewOwner",
                })[token] || "Пример",
            ),
          };
        }
        const kind = n,
          caseId = Number(action),
          act = parts[4];
        if (!["report", "appeal", "support"].includes(kind))
          fail(404, "Тип дела не найден");
        requirePermission(
          (method === "GET" ? "VIEW_" : "MANAGE_") +
            (kind === "appeal" ? "APPEALS" : "REPORTS"),
        );
        const c = kind === "support" ? (state.support||[]).find(item=>item.id===caseId) : kind === "report" ? getReport(caseId) : getAppeal(caseId),
          key = kind + ":" + caseId;
        if(!c)fail(404,"Обращение не найдено");
        state.caseEvidence ||= {};
        state.caseVersions ||= {};
        if (
          [
            "workflow",
            "decision-preview",
            "decision-confirm",
            "decision-cancel",
            "reply-template",
            "reply-template-delete",
            "review-accept",
            "review-reject",
            "review-image",
          ].includes(act)
        )
          return caseWorkflow(
            kind,
            c,
            act,
            method,
            act === "review-image"
              ? { ...body, imageId: Number(parts[5]) }
              : body,
            headers,
          );
        if (method === "GET" && act === "evidence") {
          const evidence = (state.caseEvidence[key] || []).find(
            (e) => e.id === Number(parts[5]),
          );
          if (!evidence || evidence.type !== "IMAGE")
            fail(404, "Доказательство не найдено");
          return { mime: evidence.mime, base64: evidence.base64 };
        }
        if (method === "GET")
          return {
            revision: state.caseVersions[key] || 0,
            evidence: (state.caseEvidence[key] || []).map(
              ({ base64, ...e }) => e,
            ),
            work: clone(currentWork(kind, caseId)),
            notes: clone(state.notes[key] || []),
            discussion: clone(state.discussion[key] || []),
            related: clone(c.related || []),
          };
        if (!["PENDING","OPEN"].includes(c.status)) fail(409, "Дело закрыто");
        if (body.revision !== undefined) {
          if (Number(body.revision) !== (state.caseVersions[key] || 0))
            fail(409, "Дело изменилось; черновик сохранён");
          state.caseVersions[key] = (state.caseVersions[key] || 0) + 1;
        }
        const w = currentWork(kind, caseId);
        if(kind==='support'&&act==='reply'){(state.discussion[key]||=[]).push({author:viewer().username,body:reason(body.text),createdAt:clock()});return {};}
        if(kind==='support'&&act==='close'){reason(body.reason);c.status='CLOSED';w.state='CLOSED';return {};}
        if (act === "evidence") {
          if (
            !["TEXT", "CHAT", "LINK", "IMAGE"].includes(body.type) ||
            !["STAFF", "AUTHOR"].includes(body.visibility)
          )
            fail(400, "Неверный тип доказательства");
          if (body.type === "LINK" && !/^https?:\/\//.test(body.value))
            fail(400, "Нужна http/https-ссылка");
          (state.caseEvidence[key] ||= []).push({
            id: id(),
            author: viewer().username,
            type: body.type,
            value: reason(body.value),
            visibility: body.visibility,
            createdAt: clock(),
            base64: body.base64,
            mime: body.type === "IMAGE" ? "image/png" : null,
          });
        } else if (act === "claim") {
          if (w.assignee) fail(409, "Дело уже занято");
          state.work[key] = {
            ...w,
            assignee: viewer().username,
            state: "IN_PROGRESS",
          };
        } else if (act === "note") {
          (state.notes[key] ||= []).push({
            author: viewer().username,
            body: reason(body.text),
            createdAt: clock(),
          });
        } else if (act === "work") {
          if (w.assignee !== viewer().username)
            fail(409, "Передать дело может ответственный");
          if (
            !state.admins.some(
              (a) => a.username === body.assignee && a.status === "ACTIVE",
            )
          )
            fail(400, "Сотрудник не найден");
          state.work[key] = {
            assignee: body.assignee,
            priority: body.priority,
            state: body.state,
          };
        } else if (act === "merge") {
          const target = getReport(body.targetId);
          if (
            kind !== "report" ||
            target.id === c.id ||
            target.targetUuid !== c.targetUuid ||
            target.status !== "PENDING"
          )
            fail(409, "Нужна другая открытая жалоба на того же игрока");
          c.status = "MERGED";
          const link = {
            source: c.id,
            target: target.id,
            actor: viewer().username,
          };
          (c.related ||= []).push(link);
          (target.related ||= []).push(link);
        } else if (act === "clarify") {
          if (kind !== "report") fail(400, "Уточнение доступно для жалобы");
          (state.discussion[key] ||= []).push({
            author: viewer().username,
            body: reason(body.text),
            createdAt: clock(),
            isStaff: true,
          });
          queue("clarify:" + id(), body.text);
        } else fail(404, "Неизвестное действие дела");
        audit("Изменено дело " + key + ": " + act);
        return {};
      }
      if (parts[1] === "admins" || parts[1] === "roles") {
        requirePermission(
          parts[1] === "roles" ? "MANAGE_ROLES" : "MANAGE_ADMINS",
        );
        const isRoles = parts[1] === "roles",
          list = isRoles ? state.roles : state.admins;
        if (n === "terminate-all")
          return { message: "Тестовые сессии завершены" };
        if (n === "invites") {
          if (method === "GET") return clone(state.invites);
          if (method === "DELETE") {
            state.invites = state.invites.filter(
              (x) => x.id !== Number(action),
            );
            return {};
          }
          const invite = {
            id: id(),
            code: "PREVIEW-" + id(),
            username: body.username,
            roleId: Number(body.roleId),
            status: "PENDING",
            createdAt: clock(),
            expiresAt: clock() + 86400,
          };
          state.invites.push(invite);
          return clone(invite);
        }
        if (!n) {
          if (method === "GET") return clone(list);
          const row = {
            ...clone(body),
            id: id(),
            status: "ACTIVE",
            createdAt: clock(),
          };
          list.push(row);
          return clone(row);
        }
        const item = list.find((x) => x.id === Number(n));
        if (!item) fail(404, "Запись не найдена");
        if (item.id === 1 && method === "DELETE")
          fail(409, "Управляющий защищён");
        if (method === "DELETE") {
          if (isRoles) state.roles = list.filter((x) => x !== item);
          else state.admins = list.filter((x) => x !== item);
        } else if (action === "role") item.roleId = Number(body.roleId);
        else if (method === "PUT") Object.assign(item, body);
        else if (
          !["terminate-sessions", "approve", "reject", "password"].includes(
            action,
          ) &&
          n !== "terminate-all"
        )
          fail(404, "Неизвестное действие сотрудника");
        audit("Изменена тестовая запись " + n);
        return {};
      }
      if (parts[1] === "server") {
        if (n === "config") {
          if (method === "POST") return configPatch(body);
          if (
            !has("VIEW_SERVER_SETTINGS") &&
            !Object.keys(configGroups).some(has)
          )
            fail(403, "Нет права просмотра настроек");
          return configView();
        }
        requirePermission(
          n === "maintenance"
            ? "MANAGE_MAINTENANCE"
            : n === "ops"
              ? "MANAGE_OPERATORS"
              : "MANAGE_WHITELIST",
        );
        if (n === "maintenance") {
          if (method === "POST") {
            state.config.maintenanceEnabled = !!body.enabled;
            state.config.maintenanceMessage = body.message;
          }
          return {
            enabled: state.config.maintenanceEnabled,
            message: state.config.maintenanceMessage,
          };
        }
        if (n === "whitelist") {
          if (method === "POST") {
            if (body.action === "enable" || body.action === "disable")
              state.whitelist.enabled = body.action === "enable";
            else if (body.action === "add")
              { if(!/^[A-Za-z0-9_]{1,16}$/.test(body.player||""))fail(400,"Укажите ник игрока"); if(!state.whitelist.players.includes(body.player))state.whitelist.players.push(body.player); }
            else if (body.action === "remove")
              state.whitelist.players = state.whitelist.players.filter(
                (x) => x !== body.player,
              );
          }
          return {enabled:state.whitelist.enabled,count:state.whitelist.players.length,players:state.whitelist.players.map(name=>({name}))};
        }
        if (n === "ops") {
          if (method === "POST") {
            if (body.action === "add") { if(!/^[A-Za-z0-9_]{1,16}$/.test(body.player||""))fail(400,"Укажите ник игрока"); if(!state.ops.includes(body.player))state.ops.push(body.player); }
            else state.ops = state.ops.filter((x) => x !== body.player);
          }
          return { players: clone(state.ops), ops: clone(state.ops), operators:state.ops.map(name=>({name})),count:state.ops.length };
        }
      }
      if (p === "/api/command") {
        requirePermission("EXECUTE_COMMANDS");
        audit("Симуляция команды: " + body.command);
        return {
          message:
            "Команда записана в журнал превью. На сервер она не отправлялась",
          output: ["[ПРЕВЬЮ] " + body.command],
        };
      }
      if (parts[1] === "logs") {
        requirePermission(
          n === "server" ? "VIEW_SERVER_LOGS" : "VIEW_WEB_LOGS",
        );
        if (parts[2] === "server") {
          const t = clock();
          return [
            ["Ada123", "<Ada123> кто идёт в шахту?", "CHAT", 40],
            ["Steve_77", "Steve_77 issued server command: /sethome база", "INFO", 90],
            ["Steve_77", "<Steve_77> я иду, ждите у спавна", "CHAT", 130],
            ["Ada123", "Ada123 issued server command: /home", "INFO", 210],
            ["KittyFox", "KittyFox issued server command: /tpa Ada123", "INFO", 400],
            ["KittyFox", "<KittyFox> спасибо за помощь!", "CHAT", 520],
          ].map(([actor, message, level, ago], i) => ({ id: "demo-" + i, actor, message, action: message, level, timestamp: t - ago }));
        }
        return clone(state.logs).reverse();
      }
      if (parts[1] === "staff-audit") {
        requirePermission("VIEW_STAFF_AUDIT");
        const t = clock();
        return {
          logs: [
            ["PreviewOwner", "/ban Griefer42 7d гриферство", 60],
            ["PreviewModerator", "/mute Spammer9 1h спам в чате", 300],
            ["PreviewOwner", "/sethome склад", 420],
            ["PreviewModerator", "/tp Ada123", 700],
            ["PreviewOwner", "/gamemode spectator", 900],
          ].map(([adminUsername, command, ago], i) => ({ id: "staff-" + i, adminUsername, command, timestamp: t - ago })),
          stats: { total: state.logs.length },
          admins: clone(state.admins),
        };
      }
      if (parts[1] === "auth" && n === "sessions") {
        requirePermission("MANAGE_ADMINS");
        return method === "GET" ? clone(state.sessions) : {};
      }
      if (p === "/api/auth/login-history") return clone(state.logs);
      if (parts[1] === "notifications") {
        if (method === "GET")
          return n === "unread-count"
            ? { count: state.notifications.filter((n) => !n.read).length }
            : { notifications: clone(state.notifications) };
        if (!n) {
          requirePermission("MANAGE_ADMINS");
          state.notifications.push({
            id: id(),
            ...clone(body),
            createdAt: clock(),
            read: false,
          });
        } else
          for (const notice of state.notifications)
            if (n === "read-all" || notice.id === Number(n)) notice.read = true;
        return {};
      }
      if (parts[1] === "loveauth") {
        requirePermission("MANAGE_LOVEAUTH");
        if (n === "status") return { available: true, preview: true };
        const pl = player(parts[3]);
        if (method !== "GET") {
          if (parts[4] === "unlock") pl.authLocked = false;
          else if (parts[4] === "delete") pl.authDeleted = true;
          else if (parts[4] === "reset-session") pl.authSession = false;
          else if (parts[4] === "password") pl.authSession = false;
          else if (parts[4] !== "unblock-ip") fail(404, "Действие не найдено");
          audit("LoveAuth · симуляция " + parts[4]);
          return {};
        }
        return {
          available: true,
          found: true,
          username: pl.name,
          uuid: pl.uuid,
          isRegistered: !pl.authDeleted,
          isLocked: pl.authLocked,
          isIpBlocked: false,
          hasDiscord: pl.hasDiscord,
          lastIp: pl.ip,
          alts: [],
        };
      }
      if (parts[1] === "vesuvio") {
        requirePermission(method === "GET" ? "VIEW_VESUVIO" : "MANAGE_VESUVIO");
        if(n==='wave') {
          state.moderationWave ||= [];
          if(method==='GET')return clone(state.moderationWave);
          requirePermission('MANAGE_BANS');
          for(const entry of state.moderationWave)if(entry.state==='QUEUED'&&(body.action==='execute'||entry.event===body.event)) {
            if(body.action==='edit')Object.assign(entry,{reason:body.reason,duration:body.duration});
            else entry.state=body.action==='remove'?'REMOVED':'APPLIED';
          }return {result:true};
        }
        if (n === "suspects")
          return clone(
            state.players
              .filter((p) => p.suspect)
              .map((p) => ({
                ...p,
                vl: 20,
                risk: 60,
                trust: 40,
                status: "Тестовый подозреваемый",
              })),
          );
        if (n === "violations") return clone(state.violations || []);
        if (n === "punishments") return [];
        if (n === "player") {
          const pl =
            state.players.find((p) => p.uuid === parts[3]) || player(parts[3]);
          pl.suspect = !!body.suspect;
          return {};
        }
        return { available: true, preview: true };
      }
      if (parts[1] === "analytics") {
        if(n==="general") {
          requirePermission("VIEW_ANALYTICS");
          const sections=[{id:"activity",title:"Аккаунты и активность",source:"LoveWebAdmin",fields:{"Аккаунтов в базе":state.players.length,"Активных за сутки":2}},
            ...[["clans","Кланы","LoveClans"],["duels","Дуэли","LoveDuels"],["hunt","Охота","LoveHunt"],["adaptation","Адаптации онлайн","LoveAdaptation"],["behavior","Поведение онлайн","LoveBehavior"],["contracts","Контракты","LoveContracts"]].map(([id,title,source])=>({id,title,source,fields:{"Тестовый показатель":2}}))];
          for(const [id,title,source,permission,fields] of [
            ["security","Безопасность аккаунтов","LoveAuth","MANAGE_LOVEAUTH",{"Зарегистрированных аккаунтов":3,"Заблокированных аккаунтов":0}],
            ["economy","Экономика","LoveCore","VIEW_ECONOMY",{"Монет у отслеживаемых игроков онлайн":2500,"Охват: игроков онлайн":2}],
            ["shops","Торговля","LoveShops","VIEW_ECONOMY",{"Сервисных NPC торговли":4}],
            ["moderation","Наказания","LoveWebAdmin","VIEW_BANS",{"Наказаний в истории":state.bans.length}],
            ["reports","Жалобы","LoveWebAdmin","VIEW_REPORTS",{"Всего жалоб":state.reports.length}],
            ["appeals","Апелляции","LoveWebAdmin","VIEW_APPEALS",{"Всего апелляций":state.appeals.length}],
            ["anticheat","Античит","Vesuvio","VIEW_VESUVIO",{"В очереди":0}]
          ])if(has(permission))sections.push({id,title,source,fields});
          return {scope:"server",observedAt:clock(),sections:sections.map(section=>({...section,available:true,stale:false,observedAt:clock(),reason:""}))};
        }

        requirePermission("VIEW_ANALYTICS");
        if (n === "series") {
          // Детерминированные тестовые ряды: превью не пишет и не читает настоящую статистику.
          const metric = url.searchParams.get("metric") || "online";
          const to = Number(url.searchParams.get("to")) || Math.floor(Date.now() / 1000);
          const from = Number(url.searchParams.get("from")) || to - 86400;
          const span = to - from;
          const bucket = span <= 36 * 3600 ? 3600 : span <= 8 * 86400 ? 6 * 3600 : 86400;
          const first = Math.ceil(from / bucket) * bucket;
          const points = [];
          for (let t = first, i = 0; t <= to; t += bucket, i++) {
            const wave = (Math.sin(i / 3) + 1) / 2;
            if (metric === "online") points.push({ t, avg: Math.round((3 + wave * 8) * 10) / 10, max: Math.round(5 + wave * 10) });
            else if (metric === "players") points.push({ t, logins: Math.round(20 + wave * 30), newPlayers: Math.round(2 + wave * 6), peak: 8, playtimeMinutes: 900, sessions: 30 });
            else if (metric === "performance") points.push({ t, tps: Math.round((19 + wave) * 10) / 10, tpsMin: Math.round((16 + wave * 3) * 10) / 10, mspt: Math.round((12 + wave * 20) * 10) / 10, memoryMb: Math.round(1800 + wave * 600) });
            else if (metric === "moderation") points.push({ t, bans: Math.round(wave * 4), reports: Math.round(1 + wave * 5) });
            else if (metric === "chat") points.push({ t, messages: Math.round(40 + wave * 120) });
            else points.push({ t, events: Math.round(5 + wave * 25), auth: Math.round(2 + wave * 8) });
          }
          if (metric === "plugins") {
            const charted = ["Vesuvio", "LoveEssential", "LoveClans"];
            return { metric, from, to, bucket, charted,
              points: points.map((p, i) => ({ t: p.t, p0: 2 + ((i % 5) / 4), p1: 1.2 + ((i % 3) / 5), p2: 0.6, other: 0.9 })),
              plugins: [["Vesuvio", 2.41, 480000, 38.2, "PlayerMoveEvent@me.lovelace.vesuvio.MovementListener"], ["LoveEssential", 1.35, 210000, 112.4, "me.lovelace.essential.TabTask"], ["LoveClans", 0.6, 90000, 21.0, "me.lovelace.clans.SiegeTask"], ["LoveShop", 0.22, 4000, 8.3, "me.lovelace.loveshops.MarketTask"]].map(([plugin, msPerTick, calls, maxMs, worst]) => ({ plugin, msPerTick, calls, maxMs, worst })),
              summary: { samples: points.length * 60 } };
          }
          const sum = (key) => points.reduce((acc, p) => acc + (p[key] || 0), 0);
          const top = (rows) => rows.map(([label, count]) => ({ label, count }));
          const base = { metric, from, to, bucket, points };
          if (metric === "online") return { ...base, summary: { samples: points.length * 60, peak: 15, average: 7.4 }, heatmap: Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => Math.round((2 + ((d + h) % 9)) * 10) / 10)) };
          if (metric === "players") return { ...base, summary: { logins: sum("logins"), newPlayers: sum("newPlayers"), sessions: sum("sessions"), avgSessionMinutes: 30, activePlayers: state.players.length }, distribution: top([["до 1 ч", 14], ["1–5 ч", 9], ["5–20 ч", 6], ["20–100 ч", 3], ["100 ч и больше", 1]]) };
          if (metric === "performance") return { ...base, summary: { samples: points.length * 60, tpsAverage: 19.6, tpsMin: 16.2, msptAverage: 21.5, memoryPeakMb: 2400, collectingSince: from } };
          if (metric === "moderation") return { ...base, summary: { bans: sum("bans"), reports: sum("reports") }, top: top([["Читы", 9], ["Оскорбления", 6], ["Реклама", 3]]) };
          if (metric === "chat") return { ...base, summary: { messages: sum("messages") }, top: top([["Player1", 120], ["Player2", 80]]), commands: top([["/spawn", 40], ["/home", 22]]) };
          return { ...base, summary: { events: sum("events"), auth: sum("auth") }, top: top([["Admin", 60], ["Moderator", 31]]) };
        }
        if (n === "top-players") return clone(state.players);
        if (n === "commands") return [{ command: "spawn", count: 12 }];
        return {
          totalPlayers: 3,
          uniquePlayers: 3,
          newPlayers: 1,
          totalPlaytimeHours: 30,
          avgPlaytimeMinutes: 600,
          peakOnline: 2,
          avgOnline: 1.5,
          currentOnline: 2,
          history: [],
          hourlyActivity: Array(24).fill(1),
          prevHourlyActivity: Array(24).fill(0),
          retentionRate: 66,
          periodLabel: "Превью",
          prevPeriodLabel: "Тестовый период",
          totalPlayersDatabase: 3,
          monthlyUniquePlayers: 3,
        };
      }
      if (parts[1] === "economy") {
        requirePermission(method === "GET" ? "VIEW_ECONOMY" : "MANAGE_ECONOMY");
        if (n === "history" || n === "transactions" || n === "anomalies")
          return [];
        if (method !== "GET") {
          const pl = player(body.player || body.playerName);
          pl.balance = Number(body.amount);
          audit("Тестовое изменение баланса " + pl.name);
          return {};
        }
        return {
          available: true,
          scaleVersion: 1,
          totalOnline: state.players
            .filter((p) => p.online)
            .reduce((s, p) => s + p.balance, 0),
          players: clone(state.players),
          history: [],
        };
      }
      if (parts[1] === "chatfilter") {
        requirePermission(method === "GET" || parts[2] === "check" ? "VIEW_CHATFILTER" : "MANAGE_CHATFILTER");
        state.chatfilter ||= {
          words: { bad: [{ word: "дурак", source: "game", addedBy: "PreviewOwner", addedAt: clock() }], safe: [{ word: "скрафтить", source: "bundled" }], ad: [{ word: "example.com", source: "config" }] },
          settings: [{ key: "caps.enabled", group: "Капс", label: "Фильтр капса", type: "bool", value: true, overridden: false }],
        };
        const filter = state.chatfilter;
        if (parts[2] === "status") return { available: true, version: 1 };
        if (parts[2] === "check") return { clean: true, text: String(body?.text || "") };
        if (parts[2] === "settings") {
          if (method === "GET") return clone(filter.settings);
          const setting = filter.settings.find((x) => x.key === body?.key);
          if (setting) { setting.value = body.value === undefined ? true : body.value === "true"; setting.overridden = parts[3] !== "reset"; }
          return {};
        }
        if (parts[2] === "words") {
          if (method === "GET") return clone(filter.words[url.searchParams.get("kind")] || filter.words.bad);
          const list = filter.words[body?.kind] || filter.words.bad;
          if (parts[3] === "remove") { const i = list.findIndex((x) => x.word === body.word); if (i >= 0) list.splice(i, 1); }
          else list.push({ word: String(body.word), source: "game", addedBy: viewer().username, addedAt: clock() });
          return {};
        }
      }
      if(parts[1]==="webhooks")fail(410,"Вебхуки удалены");
      if (["api-keys", "webhooks"].includes(parts[1])) {
        requirePermission("MANAGE_API");
        const list = parts[1] === "api-keys" ? state.keys : state.webhooks;
        if (method === "GET") return clone(list);
        if (method === "DELETE") {
          const i = list.findIndex((x) => x.id === Number(n));
          if (i >= 0) list.splice(i, 1);
          return {};
        }
        const item = {
          ...clone(body),
          id: id(),
          key: "PREVIEW-NOT-A-REAL-API-KEY",
          createdAt: clock(),
          isActive: true,
        };
        list.push(item);
        return clone(item);
      }
      fail(501, "Этот маршрут не моделируется: " + method + " " + p);
    }
    function request(method, path, body = {}, headers = {}) {
      try {
        const url = new URL(path, "https://preview.invalid");
        if (
          url.origin !== "https://preview.invalid" &&
          url.origin !== options.origin
        )
          fail(403, "Внешние запросы в превью запрещены");
        const normalized = {};
        for (const [k, v] of Object.entries(headers))
          normalized[k.toLowerCase()] = v;
        const data = route(method.toUpperCase(), url, body || {}, normalized);
        save();
        return { status: 200, body: { success: true, data: clone(data) } };
      } catch (error) {
        return {
          status: error.status || 500,
          body: {
            success: false,
            error: error.status ? error.message : "Ошибка модели превью",
          },
        };
      }
    }
    function scenario(name) {
      if (name === "reset") {
        state = seed(clock());
        save();
        return;
      }
      if (name === "login") {
        state.viewer = null;
        state.scenario = "default";
      } else if (name === "onboarding") {
        state.viewer = null;
        state.scenario = "onboarding";
      } else if(name==='support'){
        (state.support||=[]).push({id:id(),nick:'Ada123',topic:'question',topicLabel:'Вопрос по игре',body:'Тестовое обращение: как открыть торговую точку?',status:'OPEN',createdAt:clock(),hasChannel:false,assignee:''});
      } else if(name==='cases'){
        scenario('report');scenario('appeal');scenario('support');
        // Наполненные страницы античита: пустые очереди не показывают, как выглядит работа с ними.
        const nick=(i)=>state.players[i%state.players.length].name, minute=60;
        state.moderationWave=[
          {event:'demo-1',name:nick(0),reason:'KillAura',duration:2592000,state:'QUEUED'},
          {event:'demo-2',name:nick(1),reason:'Speed',duration:604800,state:'QUEUED'},
          {event:'demo-3',name:nick(2),reason:'Fly',duration:-1,state:'REVIEW'},
        ];
        state.violations=[['KillAura',24.5,1],['Reach',6.2,4],['Speed',11,9],['Timer',3.5,16],['Scaffold',8,25]].map(([checkName,vl,ago],i)=>(
          {id:900+i,revision:0,name:nick(i),playerName:nick(i),uuid:state.players[i%state.players.length].uuid,checkName,vl,timestamp:clock()-ago*minute,explanation:'Тестовое срабатывание'}));
      }
      else if (name === "report") createReport();
      else if (name === "ban") createBan({ targetName: "Ada123" });
      else if (name === "appeal") {
        const b =
          state.bans.find((b) => b.status === "ACTIVE") ||
          createBan({ targetName: "Ada123" });
        createAppeal({
          banId: b.id,
          reason: "Прошу проверить тестовую блокировку",
          accountVerified: true,
        });
      } else if (name === "unverified") {
        const b = createBan({ targetName: "Traveller" });
        createAppeal({
          banId: b.id,
          reason: "Апелляция по нику без привязки",
          accountVerified: false,
        });
      } else if (name === "discord-reply") {
        const a = state.appeals.find((a) => a.status === "PENDING");
        if (!a) fail(409, "Сначала создайте апелляцию");
        a.messages.push({
          id: id(),
          authorName: a.playerName,
          isStaff: false,
          message: "Ответ игрока из тестового Discord",
          createdAt: clock(),
        });
      } else if (name === "clarification-reply") {
        const r = state.reports.find((r) => r.status === "PENDING");
        if (!r) fail(409, "Сначала создайте жалобу");
        (state.discussion["report:" + r.id] ||= []).push({
          author: r.reporterName,
          body: "Событие произошло около спавна. Тестовый ответ Discord.",
          createdAt: clock(),
          isStaff: false,
        });
      } else if (name === "deliver") {
        for (const d of state.deliveries.filter((d) => d.state === "PENDING")) {
          if (d.type === "staff" && state.discord.quiet) continue;
          d.attempts++;
          d.state = state.discord.fail ? "FAILED" : "DELIVERED";
          d.error = state.discord.fail ? "Тестовая ошибка Discord" : "";
        }
      } else if (name === "failure") state.discord.fail = !state.discord.fail;
      else if (name === "quiet") state.discord.quiet = !state.discord.quiet;
      else if (name === "reconnect")
        for (const p of state.players) {
          p.online = p.isOnline = true;
          p.health = 20;
        }
      else if (name === "portal") {
        state.portalOneTimeCode = "preview-portal-" + id();
        save();
        return { code: state.portalOneTimeCode };
      } else fail(400, "Сценарий не найден");
      save();
    }
    function switchRole(n) {
      state.viewer = Number(n);
      state.pendingLogin = null;
      save();
      return me();
    }
    save();
    return {
      request,
      scenario,
      switchRole,
      snapshot: () => {
        const value = clone(state);
        value.config = configView();
        return value;
      },
      permissions,
    };
  }
  return { create, seed, permissions };
});
