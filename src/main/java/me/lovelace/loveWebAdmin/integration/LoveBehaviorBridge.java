package me.lovelace.loveWebAdmin.integration;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.plugin.ServicesManager;

/**
 * Reflection bridge к LoveBehavior (рейтинг Вежливости и Стиля игры).
 */
public class LoveBehaviorBridge {

  private static final String API_CLASS_NAME = "me.lovelace.lovebehavior.api.LoveBehaviorAPI";
  private static final UUID SYSTEM_UUID = new UUID(0L, 0L);
  private static final UUID CONSOLE_UUID = new UUID(0L, 1L);
  private static final int DEFAULT_MAX_POINTS = 7000;
  private static final int DEFAULT_POLITENESS = 3500;
  private static final int DEFAULT_PLAYSTYLE = 4000;

  private final Supplier<Object> apiSupplier;

  public LoveBehaviorBridge() {
    this.apiSupplier = LoveBehaviorBridge::lookupApiFromBukkit;
  }

  public LoveBehaviorBridge(Supplier<Object> apiSupplier) {
    this.apiSupplier = apiSupplier != null ? apiSupplier : LoveBehaviorBridge::lookupApiFromBukkit;
  }

  public boolean isAvailable() {
    return findApiInstance() != null;
  }

  private Object findApiInstance() {
    return apiSupplier.get();
  }

  private static Object lookupApiFromBukkit() {
    if (Bukkit.getServer() == null) return null;
    ServicesManager sm = Bukkit.getServicesManager();
    for (Class<?> svc : sm.getKnownServices()) {
      if (svc.getName().equals(API_CLASS_NAME)) {
        var reg = sm.getRegistration(svc);
        return (reg != null) ? reg.getProvider() : null;
      }
    }
    return null;
  }

  private Object findBehaviorManager(Object api) {
    if (api == null) return null;
    try {
      Field field = api.getClass().getDeclaredField("behaviorManager");
      field.setAccessible(true);
      return field.get(api);
    } catch (ReflectiveOperationException ignored) {
      return null;
    }
  }

  /**
   * Получает рейтинг поведения игрока (поддерживает и онлайн-кэш, и оффлайн-игроков).
   * Должен вызываться вне главного потока сервера.
   */
  public Map<String, Object> getPlayerBehavior(UUID uuid) {
    Map<String, Object> map = new LinkedHashMap<>();
    Object api = findApiInstance();
    if (api == null || uuid == null) {
      map.put("available", false);
      return map;
    }

    try {
      Class<?> cls = api.getClass();
      int pPoints;
      int sPoints;
      boolean fromCache = false;

      Optional<?> cachedData = invokeOptional(cls, api, "getPlayerData", uuid);
      if (cachedData.isPresent()) {
        Object data = cachedData.get();
        pPoints = ((Number) data.getClass().getMethod("getPolitenessPoints").invoke(data)).intValue();
        sPoints = ((Number) data.getClass().getMethod("getPlaystylePoints").invoke(data)).intValue();
        fromCache = true;
      } else {
        Object manager = findBehaviorManager(api);
        if (manager != null) {
          Object snapshot =
              manager.getClass().getMethod("loadPlayerSnapshot", UUID.class).invoke(manager, uuid);
          pPoints =
              ((Number) snapshot.getClass().getMethod("getPolitenessPoints").invoke(snapshot))
                  .intValue();
          sPoints =
              ((Number) snapshot.getClass().getMethod("getPlaystylePoints").invoke(snapshot))
                  .intValue();
        } else {
          pPoints =
              ((Number) cls.getMethod("getPolitenessPoints", UUID.class).invoke(api, uuid))
                  .intValue();
          sPoints =
              ((Number) cls.getMethod("getPlaystylePoints", UUID.class).invoke(api, uuid))
                  .intValue();
        }
      }

      int maxPoints = resolveMaxPoints(api);
      int pLevel = resolveLevel(cls, api, "resolvePolitenessLevel", "getPolitenessLevel", uuid, pPoints);
      int sLevel = resolveLevel(cls, api, "resolvePlaystyleLevel", "getPlaystyleLevel", uuid, sPoints);
      String pLevelName = resolveLevelName(cls, api, "getPolitenessLevelConfig", pLevel);
      String sLevelName = resolveLevelName(cls, api, "getPlaystyleLevelConfig", sLevel);

      map.put("available", true);
      map.put("cached", fromCache);
      map.put("politenessPoints", pPoints);
      map.put("politenessLevel", pLevel);
      map.put("politenessLevelName", pLevelName);
      map.put("playstylePoints", sPoints);
      map.put("playstyleLevel", sLevel);
      map.put("playstyleLevelName", sLevelName);
      map.put("maxPoints", maxPoints);
      map.put("defaultPoliteness", DEFAULT_POLITENESS);
      map.put("defaultPlaystyle", DEFAULT_PLAYSTYLE);
    } catch (Exception e) {
      map.put("available", false);
      map.put("error", e.getMessage());
    }

    return map;
  }

  public List<Map<String, Object>> getRepHistory(UUID uuid, int limit) {
    Object api = findApiInstance();
    if (api == null || uuid == null) return List.of();
    try {
      Method method = api.getClass().getMethod("getRepHistory", UUID.class, int.class);
      Object res = method.invoke(api, uuid, limit);
      if (!(res instanceof CompletableFuture<?> future)) return List.of();
      Object rawList = future.get(5, TimeUnit.SECONDS);
      if (!(rawList instanceof List<?> entries)) return List.of();

      List<Map<String, Object>> out = new ArrayList<>(entries.size());
      for (Object entry : entries) {
        if (entry == null) continue;
        Class<?> ec = entry.getClass();
        long id = ((Number) ec.getMethod("id").invoke(entry)).longValue();
        UUID giverUuid = (UUID) ec.getMethod("giverUuid").invoke(entry);
        Object actionObj = ec.getMethod("action").invoke(entry);
        long tsRaw = ((Number) ec.getMethod("timestamp").invoke(entry)).longValue();
        String details = (String) ec.getMethod("details").invoke(entry);

        long tsSeconds = tsRaw > 1_000_000_000_000L ? tsRaw / 1000L : tsRaw;
        String actionName = actionObj != null ? String.valueOf(actionObj) : "UNKNOWN";
        String giverName = resolveGiverName(giverUuid);

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", id);
        item.put("action", actionName);
        item.put("timestamp", tsSeconds);
        item.put("details", details != null ? details : "");
        item.put("giverUuid", giverUuid != null ? giverUuid.toString() : "");
        item.put("giverName", giverName);
        out.add(item);
      }
      return out;
    } catch (Exception e) {
      return List.of();
    }
  }

  public Map<String, Object> adjustBehavior(
      LoveWebAdmin plugin,
      UUID uuid,
      String playerName,
      String scale,
      String action,
      int amount,
      String adminName,
      String reason) {
    Object api = findApiInstance();
    if (api == null || uuid == null) {
      throw new IllegalStateException("LoveBehavior недоступен");
    }
    String cleanAction = action == null ? "" : action.trim().toLowerCase(Locale.ROOT);
    String cleanScale = scale == null ? "politeness" : scale.trim().toLowerCase(Locale.ROOT);
    if (!List.of("add", "remove", "set", "unmute").contains(cleanAction)) {
      throw new IllegalArgumentException("Неизвестное действие: " + action);
    }
    if (!"unmute".equals(cleanAction) && !List.of("politeness", "playstyle").contains(cleanScale)) {
      throw new IllegalArgumentException("Укажите шкалу: politeness или playstyle");
    }

    Map<String, Object> before = getPlayerBehavior(uuid);
    if (!Boolean.TRUE.equals(before.get("available"))) {
      throw new IllegalStateException("LoveBehavior недоступен");
    }
    int maxPoints = ((Number) before.getOrDefault("maxPoints", DEFAULT_MAX_POINTS)).intValue();
    boolean politeness = "politeness".equals(cleanScale);
    int oldVal =
        ((Number)
                before.getOrDefault(
                    politeness ? "politenessPoints" : "playstylePoints", DEFAULT_POLITENESS))
            .intValue();

    Class<?> cls = api.getClass();
    Object manager = findBehaviorManager(api);
    String auditText;
    int expectedAfter = oldVal;

    try {
      if ("unmute".equals(cleanAction)) {
        int restorePoints = DEFAULT_POLITENESS;
        if (manager != null) {
          Runnable runUnmute =
              () -> {
                try {
                  manager
                      .getClass()
                      .getMethod("unmutePlayer", UUID.class, String.class, UUID.class, String.class)
                      .invoke(manager, CONSOLE_UUID, "WebAdmin:" + adminName, uuid, playerName);
                } catch (ReflectiveOperationException ex) {
                  throw new IllegalStateException(ex);
                }
              };
          if (plugin != null && plugin.main() != null) {
            plugin.main().call(() -> {
              runUnmute.run();
              return true;
            }).join();
          } else {
            runUnmute.run();
          }
        } else {
          cls.getMethod("setPolitenessPoints", UUID.class, int.class).invoke(api, uuid, restorePoints);
          if (Bukkit.getServer() != null && plugin != null && plugin.main() != null) {
            plugin.main().call(() -> Bukkit.dispatchCommand(Bukkit.getConsoleSender(), "lovebehavioradmin unmute " + playerName)).join();
          }
        }
        expectedAfter = restorePoints;
        auditText = "Снял авто-мут порядочности";
        cleanScale = "politeness";
      } else {
        if ("set".equals(cleanAction)) {
          if (amount < 0 || amount > maxPoints) {
            throw new IllegalArgumentException("Значение должно быть от 0 до " + maxPoints);
          }
          String methodName = politeness ? "setPolitenessPoints" : "setPlaystylePoints";
          cls.getMethod(methodName, UUID.class, int.class).invoke(api, uuid, amount);
          expectedAfter = amount;
          auditText = "Установил " + cleanScale + " = " + amount;
        } else {
          if (amount < 1 || amount > maxPoints) {
            throw new IllegalArgumentException("Изменение должно быть от 1 до " + maxPoints);
          }
          int delta = "remove".equals(cleanAction) ? -amount : amount;
          String methodName = politeness ? "addPolitenessPoints" : "addPlaystylePoints";
          cls.getMethod(methodName, UUID.class, int.class).invoke(api, uuid, delta);
          expectedAfter = Math.max(0, Math.min(maxPoints, oldVal + delta));
          auditText = (delta >= 0 ? "+" : "") + delta + " " + cleanScale;
        }

        if (manager != null) {
          try {
            manager.getClass().getMethod("savePlayerAsync", UUID.class).invoke(manager, uuid);
            String fullReason =
                "WebAdmin (" + adminName + "): " + auditText
                    + (reason != null && !reason.isBlank() ? " — " + reason.trim() : "");
            manager
                .getClass()
                .getMethod("recordAdminAdjustment", UUID.class, UUID.class, String.class)
                .invoke(manager, CONSOLE_UUID, uuid, fullReason);
          } catch (ReflectiveOperationException ignored) {
          }
        }
      }
    } catch (IllegalArgumentException e) {
      throw e;
    } catch (Exception e) {
      throw new IllegalStateException("Не удалось обновить порядочность: " + e.getMessage(), e);
    }

    Map<String, Object> updated = new LinkedHashMap<>(before);
    try {
      boolean isPol = "politeness".equals(cleanScale);
      int level =
          resolveLevel(
              cls,
              api,
              isPol ? "resolvePolitenessLevel" : "resolvePlaystyleLevel",
              isPol ? "getPolitenessLevel" : "getPlaystyleLevel",
              uuid,
              expectedAfter);
      String levelName =
          resolveLevelName(
              cls,
              api,
              isPol ? "getPolitenessLevelConfig" : "getPlaystyleLevelConfig",
              level);
      updated.put(isPol ? "politenessPoints" : "playstylePoints", expectedAfter);
      updated.put(isPol ? "politenessLevel" : "playstyleLevel", level);
      updated.put(isPol ? "politenessLevelName" : "playstyleLevelName", levelName);
    } catch (Exception ignored) {
    }
    return updated;
  }

  /**
   * Изменяет очки вежливости игрока в LoveBehavior на delta (может быть положительным или отрицательным).
   * @return true если успешно изменено, false если LoveBehavior недоступен.
   */
  public boolean modifyPoliteness(UUID uuid, int delta) {
    Object api = findApiInstance();
    if (api == null || uuid == null) {
      return false;
    }

    try {
      Class<?> cls = api.getClass();

      for (Method m : cls.getMethods()) {
        if ((m.getName().equalsIgnoreCase("addPolitenessPoints")
                || m.getName().equalsIgnoreCase("modifyPolitenessPoints"))
            && m.getParameterCount() == 2
            && m.getParameterTypes()[0].equals(UUID.class)) {
          m.invoke(api, uuid, delta);
          return true;
        }
      }

      Method getMethod = null;
      Method setMethod = null;
      for (Method m : cls.getMethods()) {
        if (m.getName().equalsIgnoreCase("getPolitenessPoints") && m.getParameterCount() == 1) {
          getMethod = m;
        } else if (m.getName().equalsIgnoreCase("setPolitenessPoints")
            && m.getParameterCount() == 2) {
          setMethod = m;
        }
      }

      if (getMethod != null && setMethod != null) {
        int current = (int) getMethod.invoke(api, uuid);
        int updated = Math.max(0, current + delta);
        setMethod.invoke(api, uuid, updated);
        return true;
      }
    } catch (Exception e) {
      Bukkit.getLogger()
          .warning(
              "[LoveWebAdmin] Не удалось изменить рейтинг LoveBehavior для "
                  + uuid
                  + ": "
                  + e.getMessage());
    }

    return false;
  }

  private Optional<?> invokeOptional(Class<?> cls, Object api, String name, UUID uuid) {
    try {
      Object res = cls.getMethod(name, UUID.class).invoke(api, uuid);
      if (res instanceof Optional<?> opt) return opt;
    } catch (ReflectiveOperationException ignored) {
    }
    return Optional.empty();
  }

  private int resolveMaxPoints(Object api) {
    Object manager = findBehaviorManager(api);
    if (manager != null) {
      try {
        Object cfg = manager.getClass().getMethod("getConfigManager").invoke(manager);
        if (cfg != null) {
          return ((Number)
                  cfg.getClass()
                      .getMethod("getInt", String.class, int.class)
                      .invoke(cfg, "politeness.max_points", DEFAULT_MAX_POINTS))
              .intValue();
        }
      } catch (ReflectiveOperationException ignored) {
      }
    }
    return DEFAULT_MAX_POINTS;
  }

  private int resolveLevel(
      Class<?> cls,
      Object api,
      String resolveMethod,
      String fallbackMethod,
      UUID uuid,
      int points) {
    try {
      return ((Number) cls.getMethod(resolveMethod, int.class).invoke(api, points)).intValue();
    } catch (ReflectiveOperationException ignored) {
      try {
        return ((Number) cls.getMethod(fallbackMethod, UUID.class).invoke(api, uuid)).intValue();
      } catch (ReflectiveOperationException ignored2) {
        return 0;
      }
    }
  }

  private String resolveLevelName(Class<?> cls, Object api, String method, int level) {
    try {
      Object cfg = cls.getMethod(method, int.class).invoke(api, level);
      if (cfg == null) return "";
      Object raw = cfg.getClass().getMethod("displayName").invoke(cfg);
      if (raw == null) return "";
      return String.valueOf(raw).replaceAll("<[^>]*>", "").trim();
    } catch (ReflectiveOperationException ignored) {
      return "";
    }
  }

  private String resolveGiverName(UUID giverUuid) {
    if (giverUuid == null) return "Система";
    if (SYSTEM_UUID.equals(giverUuid)) return "Авто-модерация";
    if (CONSOLE_UUID.equals(giverUuid)) return "Консоль / WebAdmin";
    if (Bukkit.getServer() != null) {
      OfflinePlayer offline = Bukkit.getOfflinePlayer(giverUuid);
      if (offline.getName() != null && !offline.getName().isBlank()) return offline.getName();
    }
    return giverUuid.toString().substring(0, 8);
  }
}
