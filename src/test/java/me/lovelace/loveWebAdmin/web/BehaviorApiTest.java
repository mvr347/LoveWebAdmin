package me.lovelace.loveWebAdmin.web;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.ByteArrayInputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.lang.reflect.Field;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.integration.LoveBehaviorBridge;
import me.lovelace.loveWebAdmin.managers.PlayerProfileManager;
import me.lovelace.loveWebAdmin.models.Permission;
import me.lovelace.loveWebAdmin.models.WebAdmin;
import me.lovelace.loveWebAdmin.web.handlers.ApiPlayersHandler;
import org.bukkit.configuration.file.YamlConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class BehaviorApiTest {
  LoveWebAdmin plugin;
  ApiPlayersHandler playersHandler;
  FakeBehaviorApi fakeApi;
  UUID offlineUuid;
  Map<String, String> viewerOnly;
  Map<String, String> behaviorManager;

  @BeforeEach
  void setup() throws Exception {
    MockBukkit.mock();
    MockBukkit.createMockPlugin("LoveCore");
    MockBukkit.createMockPlugin("LoveEssential");
    var config = new YamlConfiguration();
    config.set("web.enabled", false);
    config.set("web.host", "127.0.0.1");
    plugin = MockBukkit.loadWithConfig(LoveWebAdmin.class, config);
    playersHandler = new ApiPlayersHandler(plugin);

    fakeApi = new FakeBehaviorApi();
    offlineUuid = UUID.fromString("11111111-2222-3333-4444-555555555555");
    plugin.getDatabaseManager().recordPlayerLogin(offlineUuid.toString(), "OfflineHero", "203.0.113.5");
    fakeApi.politeness.put(offlineUuid, 2200);
    fakeApi.playstyle.put(offlineUuid, 4800);

    // Inject fake LoveBehaviorBridge into PlayerProfileManager so ApiPlayersHandler exercises the real HTTP path
    LoveBehaviorBridge bridge = new LoveBehaviorBridge(() -> fakeApi);
    Field f = PlayerProfileManager.class.getDeclaredField("behaviorBridge");
    f.setAccessible(true);
    f.set(plugin.getPlayerProfileManager(), bridge);

    viewerOnly = session("ViewerOnly", Set.of(Permission.VIEW_PLAYERS));
    behaviorManager = session("BehaviorMod", Set.of(Permission.VIEW_PLAYERS, Permission.MANAGE_BEHAVIOR));
  }

  @AfterEach
  void stop() {
    MockBukkit.unmock();
  }

  Map<String, String> session(String name, Set<Permission> perms) {
    var role = plugin.getRoleManager().createRole(name, "", perms);
    plugin.getDatabaseManager().saveAdmin(new WebAdmin(0, name, "hash", role.id(), 100, 0));
    var saved = plugin.getDatabaseManager().getAdminByUsername(name).orElseThrow();
    return Map.of("Authorization", "Bearer " + plugin.getSessionManager().createSession(saved, role).token());
  }

  @Test
  void getBehaviorWorksForOfflinePlayerSnapshot() throws Exception {
    var res = call("GET", "/OfflineHero/behavior", null, viewerOnly);
    assertEquals(200, res.status);
    String body = res.body.toString();
    assertTrue(body.contains("\"available\":true"));
    assertTrue(body.contains("\"politenessPoints\":2200"));
    assertTrue(body.contains("\"playstylePoints\":4800"));
    assertTrue(body.contains("\"politenessLevelName\":\"Вежливый\"") || body.contains("Вежливый") || body.contains("Уровень"));
  }

  @Test
  void postBehaviorEnforcesManageBehaviorPermission() throws Exception {
    var denied =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"add\",\"scale\":\"politeness\",\"amount\":150}",
            viewerOnly);
    assertEquals(403, denied.status);
    assertEquals(2200, fakeApi.politeness.get(offlineUuid));
  }

  @Test
  void postBehaviorSupportsAddRemoveSetUnmuteAndWritesWebAudit() throws Exception {
    var added =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"add\",\"scale\":\"politeness\",\"amount\":300,\"reason\":\"Помощь новичкам\"}",
            behaviorManager);
    assertEquals(200, added.status);
    assertEquals(2500, fakeApi.politeness.get(offlineUuid));

    var removed =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"remove\",\"scale\":\"playstyle\",\"amount\":200,\"reason\":\"Токсичность\"}",
            behaviorManager);
    assertEquals(200, removed.status);
    assertEquals(4600, fakeApi.playstyle.get(offlineUuid));

    var setPlay =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"set\",\"scale\":\"playstyle\",\"amount\":5000}",
            behaviorManager);
    assertEquals(200, setPlay.status);
    assertEquals(5000, fakeApi.playstyle.get(offlineUuid));

    var unmuted =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"unmute\"}",
            behaviorManager);
    assertEquals(200, unmuted.status);
    assertEquals(offlineUuid, fakeApi.behaviorManager.lastUnmutedTarget);

    var logs = plugin.getDatabaseManager().getWebLogs(20, 0);
    assertTrue(logs.stream().anyMatch(l -> String.valueOf(l.action()).contains("OfflineHero")));
  }

  @Test
  void rejectsInvalidActionOrOutOfRangeAmount() throws Exception {
    var badAction =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"explode\",\"scale\":\"politeness\",\"amount\":10}",
            behaviorManager);
    assertEquals(400, badAction.status);

    var badAmount =
        call(
            "POST",
            "/OfflineHero/behavior",
            "{\"action\":\"set\",\"scale\":\"politeness\",\"amount\":99999}",
            behaviorManager);
    assertEquals(400, badAmount.status);
  }

  Result call(String method, String pathInfo, String body, Map<String, String> headers)
      throws Exception {
    var result = new Result();
    byte[] bytes = body == null ? new byte[0] : body.getBytes(StandardCharsets.UTF_8);
    HttpServletRequest req =
        (HttpServletRequest)
            Proxy.newProxyInstance(
                getClass().getClassLoader(),
                new Class[] {HttpServletRequest.class},
                (p, m, a) ->
                    switch (m.getName()) {
                      case "getServletPath" -> "/api/players";
                      case "getPathInfo" -> pathInfo;
                      case "getMethod" -> method;
                      case "getHeader" -> headers.get(a[0]);
                      case "getParameter" -> null;
                      case "getRemoteAddr" -> "127.0.0.1";
                      case "getContentLengthLong" -> (long) bytes.length;
                      case "getInputStream" -> stream(bytes);
                      default -> null;
                    });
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
    String name = "GET".equals(method) ? "doGet" : "doPost";
    var methodObj =
        ApiPlayersHandler.class.getDeclaredMethod(
            name, HttpServletRequest.class, HttpServletResponse.class);
    methodObj.setAccessible(true);
    methodObj.invoke(playersHandler, req, resp);
    return result;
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

  public static class FakeLevelConfig {
    private final String name;

    FakeLevelConfig(String name) {
      this.name = name;
    }

    public String displayName() {
      return name;
    }
  }

  public static class FakeSnapshot {
    private final int p;
    private final int s;

    FakeSnapshot(int p, int s) {
      this.p = p;
      this.s = s;
    }

    public int getPolitenessPoints() {
      return p;
    }

    public int getPlaystylePoints() {
      return s;
    }
  }

  public static class FakeRepEntry {
    private final long id;
    private final UUID giverUuid;
    private final String action;
    private final long timestamp;
    private final String details;

    FakeRepEntry(long id, UUID giverUuid, String action, long timestamp, String details) {
      this.id = id;
      this.giverUuid = giverUuid;
      this.action = action;
      this.timestamp = timestamp;
      this.details = details;
    }

    public long id() {
      return id;
    }

    public UUID giverUuid() {
      return giverUuid;
    }

    public String action() {
      return action;
    }

    public long timestamp() {
      return timestamp;
    }

    public String details() {
      return details;
    }
  }

  public class FakeBehaviorManager {
    UUID lastUnmutedTarget;
    final List<FakeRepEntry> logged = new ArrayList<>();

    public FakeSnapshot loadPlayerSnapshot(UUID uuid) {
      return new FakeSnapshot(
          fakeApi.politeness.getOrDefault(uuid, 3500),
          fakeApi.playstyle.getOrDefault(uuid, 4000));
    }

    public void unmutePlayer(UUID actor, String actorName, UUID target, String targetName) {
      this.lastUnmutedTarget = target;
      fakeApi.politeness.put(target, 3500);
    }

    public void savePlayerAsync(UUID uuid) {}

    public void logAdminAction(
        UUID adminUuid, String adminName, UUID targetUuid, String targetName, String details) {
      logged.add(
          new FakeRepEntry(
              logged.size() + 1L,
              adminUuid,
              "ADMIN_ADJUST",
              System.currentTimeMillis() / 1000L,
              details));
    }
  }

  public class FakeBehaviorApi {
    final Map<UUID, Integer> politeness = new HashMap<>();
    final Map<UUID, Integer> playstyle = new HashMap<>();
    public final FakeBehaviorManager behaviorManager = new FakeBehaviorManager();

    public Optional<FakeSnapshot> getPlayerData(UUID uuid) {
      return Optional.empty();
    }

    public int getMaxPoints() {
      return 7000;
    }

    public int getPolitenessPoints(UUID uuid) {
      return politeness.getOrDefault(uuid, 3500);
    }

    public int getPlaystylePoints(UUID uuid) {
      return playstyle.getOrDefault(uuid, 4000);
    }

    public int resolvePolitenessLevel(int points) {
      return points / 1000;
    }

    public int resolvePlaystyleLevel(int points) {
      return points / 1000;
    }

    public FakeLevelConfig getPolitenessLevelConfig(int level) {
      return new FakeLevelConfig("Уровень " + level);
    }

    public FakeLevelConfig getPlaystyleLevelConfig(int level) {
      return new FakeLevelConfig("Стиль " + level);
    }

    public void addPolitenessPoints(UUID uuid, int delta) {
      politeness.put(uuid, Math.max(0, Math.min(7000, getPolitenessPoints(uuid) + delta)));
    }

    public void addPlaystylePoints(UUID uuid, int delta) {
      playstyle.put(uuid, Math.max(0, Math.min(7000, getPlaystylePoints(uuid) + delta)));
    }

    public void setPolitenessPoints(UUID uuid, int val) {
      politeness.put(uuid, Math.max(0, Math.min(7000, val)));
    }

    public void setPlaystylePoints(UUID uuid, int val) {
      playstyle.put(uuid, Math.max(0, Math.min(7000, val)));
    }

    public CompletableFuture<List<FakeRepEntry>> getRepHistory(UUID uuid, int limit) {
      return CompletableFuture.completedFuture(new ArrayList<>(behaviorManager.logged));
    }
  }
}
