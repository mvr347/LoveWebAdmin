package me.lovelace.loveWebAdmin.web;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.ByteArrayInputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.Permission;
import me.lovelace.loveWebAdmin.models.WebAdmin;
import me.lovelace.loveWebAdmin.models.WebRole;
import me.lovelace.loveWebAdmin.utils.PasswordUtils;
import me.lovelace.loveWebAdmin.utils.TotpUtils;
import me.lovelace.loveWebAdmin.web.handlers.ApiAuthHandler;
import org.bukkit.configuration.file.YamlConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class TrustedIpsAnd2faFlowTest {
  LoveWebAdmin plugin;
  ApiAuthHandler authHandler;
  WebRole ownerRole;
  String secret;
  int adminId;

  @BeforeEach
  void setup() {
    MockBukkit.mock();
    MockBukkit.createMockPlugin("LoveCore");
    MockBukkit.createMockPlugin("LoveEssential");
    var config = new YamlConfiguration();
    config.set("web.enabled", false);
    config.set("web.host", "127.0.0.1");
    config.set("security.cloudflare-proxy", true);
    config.set("security.trusted-proxies", List.of("127.0.0.1", "::1"));
    plugin = MockBukkit.loadWithConfig(LoveWebAdmin.class, config);
    authHandler = new ApiAuthHandler(plugin);

    ownerRole = plugin.getRoleManager().createRole("OwnerRole", "", Set.of(Permission.values()));
    secret = TotpUtils.generateSecret();
    String hash = PasswordUtils.hash("StrongPass123!");
    plugin
        .getDatabaseManager()
        .saveAdmin(
            new WebAdmin(
                0, "Alice", hash, ownerRole.id(), 100, 0, secret, true, 0L, "", "ACTIVE", "{}", "[]"));
    var saved = plugin.getDatabaseManager().getAdminByUsername("Alice").orElseThrow();
    adminId = saved.id();
  }

  @AfterEach
  void stop() {
    MockBukkit.unmock();
  }

  static String codeForStep(String secret, long step) throws Exception {
    var generate =
        TotpUtils.class.getDeclaredMethod("generateCodeForStep", byte[].class, long.class);
    generate.setAccessible(true);
    return String.format("%06d", generate.invoke(null, TotpUtils.decodeBase32(secret), step));
  }

  static String extractChallenge(String json) {
    Matcher m = Pattern.compile("\"challenge\"\\s*:\\s*\"([^\"]+)\"").matcher(json);
    assertTrue(m.find(), "Expected challenge token in JSON: " + json);
    return m.group(1);
  }

  @Test
  void trustIpCheckboxPersistsMultiIpAndAllowsBypassUntilRemovedOrReset() throws Exception {
    // 1. Login from IP A via Cloudflare proxy -> requires 2FA
    var login1 =
        postAuth(
            "/login",
            "{\"username\":\"Alice\",\"password\":\"StrongPass123!\"}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "203.0.113.10"));
    assertEquals(200, login1.status);
    assertTrue(login1.body.toString().contains("NEED_2FA"));
    String ch1 = extractChallenge(login1.body.toString());

    // 2. Verify 2FA with trustIp = false -> logs in, does not save IP A
    String code1 = AuthenticationPolicyTest.code(secret);
    var verify1 =
        postAuth(
            "/verify-2fa",
            "{\"username\":\"Alice\",\"challenge\":\"" + ch1 + "\",\"code\":\"" + code1 + "\",\"trustIp\":false}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "203.0.113.10"));
    assertEquals(200, verify1.status);
    assertTrue(plugin.getDatabaseManager().getTrusted2faIps(adminId).isEmpty());

    // 3. Re-login from IP A still requires 2FA; now verify with trustIp = true (offset +1 step to avoid replay guard)
    var login2 =
        postAuth(
            "/login",
            "{\"username\":\"Alice\",\"password\":\"StrongPass123!\"}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "203.0.113.10"));
    assertEquals(200, login2.status);
    assertTrue(login2.body.toString().contains("NEED_2FA"));
    String ch2 = extractChallenge(login2.body.toString());

    long nextStep = (System.currentTimeMillis() / 1000L / 30L) + 1L;
    String codeNext = codeForStep(secret, nextStep);
    var verify2 =
        postAuth(
            "/verify-2fa",
            "{\"username\":\"Alice\",\"challenge\":\"" + ch2 + "\",\"code\":\"" + codeNext + "\",\"trustIp\":true}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "203.0.113.10"));
    assertEquals(200, verify2.status);
    var trusted = plugin.getDatabaseManager().getTrusted2faIps(adminId);
    assertEquals(1, trusted.size());
    assertEquals("203.0.113.10", trusted.get(0).get("ip"));

    // 4. Subsequent login from IP A bypasses 2FA
    var bypass =
        postAuth(
            "/login",
            "{\"username\":\"Alice\",\"password\":\"StrongPass123!\"}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "203.0.113.10"));
    assertEquals(200, bypass.status);
    assertTrue(bypass.body.toString().contains("\"token\""));
    assertFalse(bypass.body.toString().contains("NEED_2FA"));

    // 5. Add a second trusted IP directly and verify both bypass 2FA
    plugin
        .getDatabaseManager()
        .upsertTrusted2faIp(adminId, "198.51.100.77", "Home", System.currentTimeMillis() / 1000L);
    var bypass2 =
        postAuth(
            "/login",
            "{\"username\":\"Alice\",\"password\":\"StrongPass123!\"}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "198.51.100.77"));
    assertEquals(200, bypass2.status);
    assertTrue(bypass2.body.toString().contains("\"token\""));

    // 6. Removing IP A forces 2FA again for IP A, while IP B remains trusted
    int entryId = ((Number) trusted.get(0).get("id")).intValue();
    assertTrue(plugin.getDatabaseManager().removeTrusted2faIp(adminId, entryId));
    var loginAfterRemove =
        postAuth(
            "/login",
            "{\"username\":\"Alice\",\"password\":\"StrongPass123!\"}",
            "173.245.48.10",
            Map.of("CF-Connecting-IP", "203.0.113.10"));
    assertTrue(loginAfterRemove.body.toString().contains("NEED_2FA"));

    // 7. Resetting password clears all trusted 2FA IPs
    plugin.getAdminManager().resetPassword("Owner", adminId);
    assertTrue(plugin.getDatabaseManager().getTrusted2faIps(adminId).isEmpty());
  }

  @Test
  void invalidCodeKeepsChallengeAliveWhileExpiredChallengeReturnsChallengeExpired()
      throws Exception {
    // 1. Start password challenge
    var login =
        postAuth(
            "/login",
            "{\"username\":\"Alice\",\"password\":\"StrongPass123!\"}",
            "127.0.0.1",
            Map.of());
    assertEquals(200, login.status);
    assertTrue(login.body.toString().contains("NEED_2FA"));
    String ch = extractChallenge(login.body.toString());

    // 2. Malformed code (non-6 digits) returns 400 + INVALID_2FA_CODE without burning challenge
    var malformed =
        postAuth(
            "/verify-2fa",
            "{\"username\":\"Alice\",\"challenge\":\"" + ch + "\",\"code\":\"12ab\"}",
            "127.0.0.1",
            Map.of());
    assertEquals(400, malformed.status);
    assertTrue(malformed.body.toString().contains("INVALID_2FA_CODE"));

    // 3. Wrong 6-digit code returns 401 + INVALID_2FA_CODE and still leaves challenge valid
    var wrong =
        postAuth(
            "/verify-2fa",
            "{\"username\":\"Alice\",\"challenge\":\"" + ch + "\",\"code\":\"000000\"}",
            "127.0.0.1",
            Map.of());
    assertEquals(401, wrong.status);
    assertTrue(wrong.body.toString().contains("INVALID_2FA_CODE"));

    // 4. Valid code immediately succeeds without re-entering password!
    long prevStep = (System.currentTimeMillis() / 1000L / 30L) - 1L;
    String validCode = codeForStep(secret, prevStep);
    var ok =
        postAuth(
            "/verify-2fa",
            "{\"username\":\"Alice\",\"challenge\":\"" + ch + "\",\"code\":\"" + validCode + "\",\"trustIp\":false}",
            "127.0.0.1",
            Map.of());
    assertEquals(200, ok.status);
    assertTrue(ok.body.toString().contains("\"token\""));

    // 5. After challenge is consumed, reusing the same challenge returns CHALLENGE_EXPIRED
    var expired =
        postAuth(
            "/verify-2fa",
            "{\"username\":\"Alice\",\"challenge\":\"" + ch + "\",\"code\":\"123456\"}",
            "127.0.0.1",
            Map.of());
    assertEquals(401, expired.status);
    assertTrue(expired.body.toString().contains("CHALLENGE_EXPIRED"));
  }

  @Test
  void trustedIpsApiAndSensitivePolicyWorkCorrectly() throws Exception {
    var admin = plugin.getDatabaseManager().getAdminByUsername("Alice").orElseThrow();
    String token = plugin.getSessionManager().createSession(admin, ownerRole).token();

    assertTrue(SensitiveActions.requiresSecondFactor("/api/me/trusted-ips"));
    assertTrue(SensitiveActions.requiresSecondFactor("/api/me/trusted-ips/12"));

    var added =
        call(
            "/api/me",
            "POST",
            "/trusted-ips",
            "{\"ip\":\"203.0.113.55\",\"label\":\"Office\"}",
            "127.0.0.1",
            Map.of("Authorization", "Bearer " + token));
    assertEquals(200, added.status);
    assertTrue(added.body.toString().contains("203.0.113.55"));

    var listed =
        call(
            "/api/me",
            "GET",
            "/trusted-ips",
            null,
            "127.0.0.1",
            Map.of("Authorization", "Bearer " + token));
    assertEquals(200, listed.status);
    assertTrue(listed.body.toString().contains("Office"));

    var trusted = plugin.getDatabaseManager().getTrusted2faIps(adminId);
    assertEquals(1, trusted.size());
    int id = ((Number) trusted.get(0).get("id")).intValue();

    var deleted =
        call(
            "/api/me",
            "DELETE",
            "/trusted-ips/" + id,
            null,
            "127.0.0.1",
            Map.of("Authorization", "Bearer " + token));
    assertEquals(200, deleted.status);
    assertTrue(plugin.getDatabaseManager().getTrusted2faIps(adminId).isEmpty());
  }

  Result postAuth(String pathInfo, String body, String remoteAddr, Map<String, String> headers)
      throws Exception {
    return call("/api/auth", "POST", pathInfo, body, remoteAddr, headers);
  }

  Result call(
      String servletPath,
      String method,
      String pathInfo,
      String body,
      String remoteAddr,
      Map<String, String> headers)
      throws Exception {
    var result = new Result();
    HttpServletRequest req = proxyReq(method, servletPath, pathInfo, body, remoteAddr, headers);
    HttpServletResponse resp =
        (HttpServletResponse)
            Proxy.newProxyInstance(
                getClass().getClassLoader(),
                new Class[] {HttpServletResponse.class},
                (p, m, a) ->
                    switch (m.getName()) {
                      case "getWriter" -> new PrintWriter(result.body);
                      case "setStatus" -> {
                        result.status = (int) a[0];
                        yield null;
                      }
                      case "isCommitted" -> false;
                      default -> null;
                    });
    String methodName =
        switch (method) {
          case "GET" -> "doGet";
          case "DELETE" -> "doDelete";
          default -> "doPost";
        };
    var m =
        ApiAuthHandler.class.getDeclaredMethod(
            methodName, HttpServletRequest.class, HttpServletResponse.class);
    m.setAccessible(true);
    m.invoke(authHandler, req, resp);
    return result;
  }

  HttpServletRequest proxyReq(
      String method,
      String servletPath,
      String pathInfo,
      String body,
      String remoteAddr,
      Map<String, String> headers) {
    byte[] bytes = body == null ? new byte[0] : body.getBytes(StandardCharsets.UTF_8);
    return (HttpServletRequest)
        Proxy.newProxyInstance(
            getClass().getClassLoader(),
            new Class[] {HttpServletRequest.class},
            (p, m, a) ->
                switch (m.getName()) {
                  case "getServletPath" -> servletPath;
                  case "getPathInfo" -> pathInfo;
                  case "getRequestURI" -> servletPath + (pathInfo == null ? "" : pathInfo);
                  case "getMethod" -> method;
                  case "getHeader" -> headers.get(a[0]);
                  case "getRemoteAddr" -> remoteAddr;
                  case "getContentLengthLong" -> (long) bytes.length;
                  case "getInputStream" -> stream(bytes);
                  default -> null;
                });
  }

  static ServletInputStream stream(byte[] bytes) {
    var in = new ByteArrayInputStream(bytes);
    return new ServletInputStream() {
      public int read() {
        return in.read();
      }

      public boolean isFinished() {
        return in.available() == 0;
      }

      public boolean isReady() {
        return true;
      }

      public void setReadListener(ReadListener listener) {}
    };
  }

  static class Result {
    int status = 200;
    StringWriter body = new StringWriter();
  }
}
