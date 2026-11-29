package me.lovelace.loveWebAdmin.web.handlers;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.Permission;
import me.lovelace.loveWebAdmin.models.WebSession;
import me.lovelace.loveWebAdmin.utils.JsonUtils;

/**
 * Общие хелперы для всех API хендлеров: аутентификация, проверка прав, JSON I/O.
 */
public abstract class ApiHandlerSupport extends HttpServlet {

    protected final LoveWebAdmin plugin;

    protected ApiHandlerSupport(LoveWebAdmin plugin) {
        this.plugin = plugin;
    }

  /**
   * Ловит некорректный ввод (битый JSON тела запроса через {@link JsonUtils#parseObject},
   * нечисловые path-параметры вроде id и т.п.), который иначе всплывал бы как необработанное
   * исключение до контейнера — тот отдаёт свою страницу ошибки по умолчанию (potentially раскрывая
   * stacktrace) вместо аккуратного JSON 400/500 и не логировался бы через plugin.getLogger(). Не
   * меняет поведение при корректных запросах — проверки прав/сессии внутри doGet/doPost/...
   * выполняются как раньше, до разбора тела.
   */
  @Override
  protected void service(HttpServletRequest req, HttpServletResponse resp)
      throws ServletException, IOException {
    boolean mutation = java.util.Set.of("POST", "PUT", "PATCH", "DELETE").contains(req.getMethod());
    String path = req.getRequestURI();
    String actionPath =
        req.getServletPath() == null
            ? path
            : req.getServletPath() + java.util.Objects.toString(req.getPathInfo(), "");
    if (mutation
        && me.lovelace.loveWebAdmin.web.SensitiveActions.requiresSecondFactor(actionPath)) {
      var session = requireSession(req, resp);
      if (session.isEmpty()) return;
      if (session.get().adminId() <= 0) {
        sendError(resp, 403, "Подтвердите это действие через личную учётную запись сотрудника");
        return;
      }
      var current = plugin.getDatabaseManager().getAdminById(session.get().adminId());
      if (current.isEmpty() || !"ACTIVE".equals(current.get().status())) {
        sendError(resp, 403, "Аккаунт сотрудника недоступен");
        return;
      }
      var admin = current.get();
      if (!admin.totpEnabled() || admin.totpSecret() == null || admin.totpSecret().isBlank()) {
        sendError(resp, 403, "Для изменения доступа требуется настроенная 2FA");
        return;
      }
      String code = req.getHeader("X-LWA-2FA");
      if (code == null || code.isBlank()) {
        sendJson(
            resp,
            403,
            JsonUtils.toJson(
                Map.of(
                    "success",
                    false,
                    "code",
                    "SECOND_FACTOR_REQUIRED",
                    "error",
                    "Подтвердите действие кодом 2FA")));
        return;
      }
      if (!verifySensitiveCode(req, resp, admin, code)) return;
    }
    if (mutation
        && path.matches("/api/appeals/[0-9]+/(reply|review)")
        && plugin.operations() != null) {
      String author = req.getHeader("X-Appeal-Token");
      int id = Integer.parseInt(path.split("/")[3]);
      var staff = authenticate(req);
      boolean manager = staff.isPresent() && hasPermission(staff.get(), Permission.MANAGE_APPEALS);
      try {
        if (!manager && plugin.moderation().author(id, author)) {
          me.lovelace.loveWebAdmin.web.MutationRequests.execute(
              plugin.operations(),
              "appeal-author:" + me.lovelace.loveWebAdmin.database.ModerationStore.hash(author),
              req,
              resp,
              permission -> false,
              this::invokeSafely);
          return;
        }
      } catch (java.sql.SQLException error) {
        throw new ServletException(error);
      }
    }
    if (mutation
        && !path.equals("/api/appeals")
        && !path.equals("/api/appeals/")
        && !path.startsWith("/api/auth")
        && !path.equals("/api/portal/exchange")
        && plugin.operations() != null) {
      var session = authenticate(req);
      if (session.isPresent()) {
        var current = plugin.getDatabaseManager().getAdminById(session.get().adminId());
        if (session.get().adminId() > 0
            && (current.isEmpty() || !"ACTIVE".equals(current.get().status()))) {
          sendError(resp, 403, "Аккаунт сотрудника недоступен");
          return;
        }
        me.lovelace.loveWebAdmin.web.MutationRequests.execute(
            plugin.operations(),
            operationActor(session.get()),
            req,
            resp,
            permission ->
                java.util.Arrays.stream(permission.split(","))
                    .allMatch(
                        value ->
                            value.isBlank()
                                || hasPermission(session.get(), Permission.valueOf(value))),
            this::invokeSafely);
        return;
      }
    }
    invokeSafely(req, resp);
  }

    protected String clientIp(HttpServletRequest req) {
        return me.lovelace.loveWebAdmin.web.ClientIpResolver.resolve(plugin, req);
    }

    protected boolean verifySensitiveCode(HttpServletRequest req, HttpServletResponse resp,
      me.lovelace.loveWebAdmin.models.WebAdmin admin, String code) throws IOException {
    var attempts = plugin.getLoginAttemptTracker();
    String ipKey = "stepup-ip:" + clientIp(req), userKey = "stepup-user:" + admin.id();
    if (attempts.getLockedRemainingSeconds(ipKey, userKey) > 0) {
      sendError(resp, 429, "Слишком много неверных кодов. Повторите позже");
      return false;
    }
    if (!me.lovelace.loveWebAdmin.utils.TotpUtils.verifyCode(admin.totpSecret(), code)) {
      attempts.recordFailureAndCheckNewlyLocked(ipKey, userKey);
      sendError(resp, 403, "Неверный или уже использованный код 2FA. Дождитесь нового кода");
      return false;
    }
    attempts.recordSuccess(ipKey, userKey);
    return true;
  }

  protected String operationActor(WebSession session) {
    return session.adminId() == -999 ? "key:" + session.token() : "staff:" + session.adminId();
  }

  private void invokeSafely(HttpServletRequest req, HttpServletResponse resp)
      throws ServletException, IOException {
        try {
            super.service(req, resp);
        } catch (PayloadTooLargeException e) {
            if (!resp.isCommitted()) {
                sendError(resp, 413, "Тело запроса слишком большое");
            }
        } catch (me.lovelace.loveWebAdmin.utils.ActionRejectedException e) {
            if(!resp.isCommitted())sendError(resp,409,e.getMessage());
        } catch (IllegalArgumentException e) {
            if (!resp.isCommitted()) {
                sendError(resp, 400, "Некорректный запрос");
            }
        } catch (RuntimeException e) {
      plugin
          .getLogger()
          .warning("Необработанная ошибка при обработке запроса " + req.getRequestURI() + ": " + e);
            if (!resp.isCommitted()) {
                sendError(resp, 500, "Внутренняя ошибка сервера");
            }
        }
    }

    protected Optional<WebSession> authenticate(HttpServletRequest req) {
        // 1. Проверяем заголовок X-API-Key
        String apiKey = req.getHeader("X-API-Key");
        if (apiKey != null && !apiKey.isBlank()) {
            if (plugin.getApiKeyManager() != null) {
                var opt = plugin.getApiKeyManager().validateKey(apiKey.trim());
                if (opt.isPresent()) {
                    return Optional.of(createApiKeySession(opt.get(), req));
                }
            }
        }

        // 2. Проверяем заголовок Authorization
        String header = req.getHeader("Authorization");
        if (header == null) return Optional.empty();

        if (header.startsWith("Bearer ")) {
            String token = header.substring("Bearer ".length()).trim();
            if (token.startsWith("lwa_live_") && plugin.getApiKeyManager() != null) {
                var opt = plugin.getApiKeyManager().validateKey(token);
                if (opt.isPresent()) {
                    return Optional.of(createApiKeySession(opt.get(), req));
                }
            }
            return plugin.getSessionManager().validate(token, clientIp(req)).flatMap(session ->
                plugin.getDatabaseManager().getAdminById(session.adminId()).filter(admin->"ACTIVE".equals(admin.status()))
                    .map(admin->new WebSession(session.token(),admin.id(),admin.username(),admin.roleId(),session.expiresAt(),session.ip(),session.userAgent(),session.createdAt(),session.lastUsedAt())));
        }
        return Optional.empty();
    }

    private WebSession createApiKeySession(me.lovelace.loveWebAdmin.models.ApiKeyRecord apiKey, HttpServletRequest req) {
        long now = System.currentTimeMillis() / 1000L;
        String ip = clientIp(req);
        String ua = req.getHeader("User-Agent");
        return new WebSession(
            apiKey.keyHash(),
            -999, // Специальный маркер сессии API ключа
            apiKey.name() + " [API Key]",
            -999,
            now + 86400,
            ip,
            ua != null ? ua : "API Client",
            now,
            now
        );
    }

    protected boolean hasPermission(WebSession session, Permission permission) {
        if (session.adminId() == -999) {
            if (plugin.getApiKeyManager() != null) {
                return plugin.getApiKeyManager().hasPermission(session.token(), permission);
            }
            return false;
        }
        return plugin.getDatabaseManager().getAdminById(session.adminId())
            .filter(admin->"ACTIVE".equals(admin.status()))
            .flatMap(admin->plugin.getDatabaseManager().getRoleById(admin.roleId()))
            .map(role -> role.isOwner() || role.permissions().contains(permission))
            .orElse(false);
    }

    /** One current account/role lookup for aggregate endpoints; never cache granted rights. */
    protected java.util.Set<Permission> currentPermissions(WebSession session) {
        if (session.adminId() == -999) {
            var rights=java.util.EnumSet.noneOf(Permission.class);
            for(var permission:Permission.values())if(hasPermission(session,permission))rights.add(permission);
            return rights;
        }
        return plugin.getDatabaseManager().getAdminById(session.adminId())
            .filter(admin->"ACTIVE".equals(admin.status()))
            .flatMap(admin->plugin.getDatabaseManager().getRoleById(admin.roleId()))
            .map(role->role.isOwner()?java.util.Set.copyOf(java.util.EnumSet.allOf(Permission.class)):java.util.Set.copyOf(role.permissions()))
            .orElse(java.util.Set.of());
    }

    protected Optional<WebSession> requireSession(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Optional<WebSession> session = authenticate(req);
        if (session.isEmpty()) {
            sendError(resp, 401, "Требуется авторизация");
            return Optional.empty();
        }

        if (plugin.isMaintenanceMode()) {
            boolean bypass = hasPermission(session.get(), Permission.BYPASS_MAINTENANCE) || hasPermission(session.get(), Permission.MANAGE_ADMINS);
            if (!bypass) {
                sendError(resp, 503, "MAINTENANCE: " + plugin.getMaintenanceMessage());
                return Optional.empty();
            }
        }

        return session;
    }

    protected Optional<WebSession> requirePermission(HttpServletRequest req, HttpServletResponse resp, Permission permission) throws IOException {
        Optional<WebSession> sessionOpt = requireSession(req, resp);
        if (sessionOpt.isEmpty()) return Optional.empty();
        if (!hasPermission(sessionOpt.get(), permission)) {
            sendError(resp, 403, "Недостаточно прав");
            return Optional.empty();
        }
    String previous = (String) req.getAttribute("lwa.permission");
    req.setAttribute(
        "lwa.permission",
        previous == null ? permission.name() : previous + "," + permission.name());
        return sessionOpt;
    }

    /** Upper bound for a request body; every legitimate JSON payload of this API is far below it. */
    private static final int MAX_BODY_BYTES = 1_048_576;

    /** Thrown by {@link #readBody} when the client sends more than {@link #MAX_BODY_BYTES}. */
    public static final class PayloadTooLargeException extends RuntimeException {
        public PayloadTooLargeException() {
            super("Request body too large");
        }
    }

    /**
     * Reads the request body with a hard size cap. {@code readAllBytes()} buffered whatever the client
     * sent - including on endpoints reachable before any session check - so a single huge POST could
     * exhaust the heap.
     */
    protected String readBody(HttpServletRequest req) throws IOException {
        if (req.getContentLengthLong() > MAX_BODY_BYTES) {
            throw new PayloadTooLargeException();
        }
        try (var in = req.getInputStream()) {
            byte[] buf = in.readNBytes(MAX_BODY_BYTES + 1);
            if (buf.length > MAX_BODY_BYTES) {
                throw new PayloadTooLargeException();
            }
            return new String(buf, StandardCharsets.UTF_8);
        }
    }

    protected Map<String, Object> readJsonBody(HttpServletRequest req) throws IOException {
        String body = readBody(req);
        if (body.isBlank()) return Map.of();
        return JsonUtils.parseObject(body);
    }

    protected String stringOrNull(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    protected int parseIntOrDefault(String value, int defaultValue) {
        if (value == null) return defaultValue;
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }

    protected void sendJson(HttpServletResponse resp, int status, String json) throws IOException {
        resp.setStatus(status);
        resp.setContentType("application/json; charset=UTF-8");
        resp.getWriter().write(json);
    }

    protected void sendSuccess(HttpServletResponse resp, Object data) throws IOException {
        sendJson(resp, 200, JsonUtils.success(data));
    }

    protected void sendError(HttpServletResponse resp, int status, String message) throws IOException {
        sendJson(resp, status, JsonUtils.error(message));
    }
}
