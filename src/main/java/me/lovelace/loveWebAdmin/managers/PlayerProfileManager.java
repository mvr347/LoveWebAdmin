package me.lovelace.loveWebAdmin.managers;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.integration.LoveAuthBridge;
import me.lovelace.loveWebAdmin.integration.LoveBehaviorBridge;
import me.lovelace.loveWebAdmin.integration.VesuvioBridge;
import me.lovelace.loveWebAdmin.models.WebBan;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

/**
 * Агрегирует полную информацию об игроке (онлайн статус, пинг, наигранное время,
 * чат-логи, репутацию LoveBehavior, показатели Античита, баны)
 * и вычисляет сводный рейтинг доверия (Trust Score).
 */
public class PlayerProfileManager {

    private final LoveWebAdmin plugin;
    private final LoveBehaviorBridge behaviorBridge;
    private final LoveAuthBridge authBridge;
    private final VesuvioBridge vesuvioBridge;

    public PlayerProfileManager(LoveWebAdmin plugin) {
        this.plugin = plugin;
        this.behaviorBridge = new LoveBehaviorBridge();
        this.authBridge = new LoveAuthBridge();
        this.vesuvioBridge = (plugin != null && plugin.getVesuvioBridge() != null)
                ? plugin.getVesuvioBridge()
                : new VesuvioBridge();
    }

    public Map<String, Object> getFullProfile(String playerNameOrUuid) {
        Map<String, Object> profile = new LinkedHashMap<>();

        String requested=playerNameOrUuid.trim();
        var stored=plugin.getDatabaseManager().getPlayerStats(requested);
        UUID known=null;
        try{known=UUID.fromString(requested);}catch(IllegalArgumentException ignored){}
    if (known == null && stored.isPresent() && stored.get().get("uuid") != null)
      known = UUID.fromString(stored.get().get("uuid").toString());
        final UUID lookupId=known;
    Live live =
        plugin
            .main()
            .call(
                () -> {
                  Player player =
                      lookupId == null
                          ? Bukkit.getPlayerExact(requested)
                          : Bukkit.getPlayer(lookupId);
                  if (player == null || !player.isOnline()) return null;
                  var economy = plugin.getLoveEconomyBridge();
                  String address =
                      player.getAddress() == null || player.getAddress().getAddress() == null
                          ? "—"
                          : player.getAddress().getAddress().getHostAddress();
                  return new Live(
                      player.getUniqueId(),
                      player.getName(),
                      player.getPing(),
                      address,
                      economy.isAvailable() ? economy.balance(player) : null);
                })
            .join();
    if (live == null && stored.isEmpty())
      throw new IllegalArgumentException("Игрок не найден в данных сервера");
        UUID uuid=live!=null?live.uuid():known;
        String name=live!=null?live.name():stored.get().get("name").toString();
        profile.put("name", name);
        profile.put("uuid", uuid.toString());
        profile.put("isOnline", live != null);
        profile.put("ping", live != null ? live.ping() : null);

        // IP адрес
        String ip = "—";
        if (live != null) {
            ip = live.ip();
        } else {
            var stats = plugin.getDatabaseManager().getPlayerStats(name);
            if (stats.isPresent() && stats.get().get("lastIp") != null) {
                ip = String.valueOf(stats.get().get("lastIp"));
            }
        }
        profile.put("ip", ip);

        // Статистика активности
        long firstJoined = 0;
        long lastSeen = 0;
        long playtimeSeconds = 0;

        var dbStats = plugin.getDatabaseManager().getPlayerStats(uuid.toString());
        if (dbStats.isPresent()) {
            Map<String, Object> s = dbStats.get();
            firstJoined = ((Number) s.getOrDefault("firstJoinedAt", 0)).longValue();
            lastSeen = ((Number) s.getOrDefault("lastSeenAt", 0)).longValue();
            playtimeSeconds = ((Number) s.getOrDefault("playtimeSeconds", 0)).longValue();
        }
        profile.put("firstJoinedAt", firstJoined);
        profile.put("lastSeenAt", lastSeen);
        profile.put("playtimeSeconds", playtimeSeconds);

        // 1. Поведение LoveBehavior (безопасно с IO-потока; поддерживает и оффлайн-игроков)
        Map<String, Object> behaviorData = behaviorBridge.getPlayerBehavior(uuid);
        profile.put("behavior", behaviorData);

        // 2. Античит
        Map<String, Object> anticheatData = new LinkedHashMap<>();
        VesuvioBridge vb = (vesuvioBridge != null) ? vesuvioBridge : (plugin != null ? plugin.getVesuvioBridge() : null);
        boolean isVesuvioAvail = vb != null && vb.isAvailable();
        anticheatData.put("available", isVesuvioAvail);
        double anticheatRisk = 0.0;
        double anticheatVl = 0.0;
        boolean manualSuspect = false;

        if (isVesuvioAvail) {
            try {
        Object detail =
            plugin
                .main()
                .call(() -> vb.call("getPlayerDetail", new Class<?>[] {UUID.class}, uuid))
                .join();
                if (detail instanceof Map<?, ?> dMap) {
                    anticheatData.putAll((Map<String, Object>) dMap);
                    Object r = dMap.get("risk");
                    if (r instanceof Number nr) anticheatRisk = nr.doubleValue();
                    Object v = dMap.get("vl");
                    if (v instanceof Number nv) anticheatVl = nv.doubleValue();
                    Object ms = dMap.get("manualSuspect");
                    if (ms instanceof Boolean mb) manualSuspect = mb;
                }
            } catch (Exception ignored) {}
        }
        profile.put("anticheat", anticheatData);

        // 3. Баны игрока
        List<WebBan> playerBans = plugin.getDatabaseManager().getActiveBansForPlayer(name, uuid.toString(), ip);
        profile.put("activeBansCount", playerBans.size());
        profile.put("hasActiveBan", !playerBans.isEmpty());

        // 4. Последние сообщения в чате
        List<Map<String, Object>> recentChat = plugin.getDatabaseManager().getPlayerChatLogs(name, 25);
        profile.put("recentChat", recentChat);

        // 5. Расчёт сводного рейтинга доверия (Trust Score)
        TrustScore trustScore = computeTrustScore(behaviorData, anticheatRisk, anticheatVl, manualSuspect, playerBans.size(), playtimeSeconds, firstJoined);
        profile.put("trustScore", trustScore.score());
        profile.put("trustGrade", trustScore.grade());
        profile.put("trustDescription", trustScore.description());
        profile.put("trustColor", trustScore.color());
    profile.put("trustFactors", trustScore.factors());

        // 6. Баланс LoveEconomy
        Map<String, Object> ecoData = new LinkedHashMap<>();
        var ecoBridge = plugin != null ? plugin.getLoveEconomyBridge() : null;
        boolean isEcoAvail = ecoBridge != null && ecoBridge.isAvailable();
        ecoData.put("available", isEcoAvail);
        ecoData.put("currencyName", isEcoAvail ? ecoBridge.currencyName() : "монет");
        if (live != null && live.balance()!=null && isEcoAvail) {
            ecoData.put("balance", live.balance());
            ecoData.put("isLive", true);
        } else {
            ecoData.put("balance", null);
            ecoData.put("isLive", false);
        }
        profile.put("economy", ecoData);

        // 7. Заметки персонала
        profile.put("staffNotes", plugin.getDatabaseManager().getPlayerStaffNotes(name));

        // 8. История банов
        profile.put("bans", playerBans.stream().map(b -> {
            Map<String, Object> bm = new LinkedHashMap<>();
            bm.put("id", b.id());
            bm.put("ruleReason", b.ruleReason());
            bm.put("description", b.description() != null ? b.description() : "");
            bm.put("creatorName", b.creatorName());
            bm.put("createdAt", b.createdAt());
            bm.put("status", b.status());
            return bm;
        }).toList());

        return profile;
    }

    public LoveBehaviorBridge getBehaviorBridge() {
        return behaviorBridge;
    }

    private record Live(UUID uuid,String name,int ping,String ip,Long balance) {}

    private TrustScore computeTrustScore(
            Map<String, Object> behaviorData,
            double anticheatRisk,
            double anticheatVl,
            boolean manualSuspect,
            int activeBansCount,
            long playtimeSeconds,
            long firstJoinedTimestamp) {

    var factors = new java.util.ArrayList<String>();
    factors.add("Базовая оценка: +70");
        double baseScore = 70.0; // Базовый уровень

        // LoveBehavior влияние (+20 / -20)
        if (Boolean.TRUE.equals(behaviorData.get("available"))) {
            int pPoints = (int) behaviorData.getOrDefault("politenessPoints", 3500);
            int sPoints = (int) behaviorData.getOrDefault("playstylePoints", 3500);
            double behaviorBonus = ((pPoints - 3500) / 3500.0) * 15.0 + ((sPoints - 3500) / 3500.0) * 10.0;
            baseScore += behaviorBonus;
      factors.add(
          "Поведение и стиль игры: "
              + String.format(java.util.Locale.ROOT, "%+.1f", behaviorBonus));
        }

        // Штрафы античита
        if (anticheatRisk > 0) {
      factors.add(
          "Риск нарушений: −" + String.format(java.util.Locale.ROOT, "%.1f", anticheatRisk * 0.4));
            baseScore -= (anticheatRisk * 0.4); // до -40 баллов
        }
        if (anticheatVl > 0) {
      factors.add(
          "Срабатывания проверок: −"
              + String.format(java.util.Locale.ROOT, "%.1f", Math.min(anticheatVl * 0.2, 15.0)));
            baseScore -= Math.min(anticheatVl * 0.2, 15.0);
        }
        if (manualSuspect) {
      baseScore -= 15.0;
      factors.add("Ручное наблюдение сотрудника: −15");
        }

        // Штраф за активные баны
        if (activeBansCount > 0) {
      baseScore -= (activeBansCount * 40.0);
      factors.add("Учтённые блокировки (" + activeBansCount + "): −" + (activeBansCount * 40));
        }

        // Бонус за наигранное время (до +15 баллов)
        double hours = playtimeSeconds / 3600.0;
    baseScore += Math.min(hours * 0.5, 15.0);
    factors.add(
        "Время игры: +"
            + String.format(java.util.Locale.ROOT, "%.1f", Math.min(hours * 0.5, 15.0)));

        // Бонус за выдержку аккаунта (>30 дней)
        long now = System.currentTimeMillis() / 1000L;
        if (firstJoinedTimestamp > 0 && (now - firstJoinedTimestamp) > 30L * 86400L && activeBansCount == 0) {
      baseScore += 5.0;
      factors.add("Аккаунт старше 30 дней без учтённых блокировок: +5");
        }

        int finalScore = (int) Math.round(Math.max(0, Math.min(100, baseScore)));

        String grade;
        String description;
        String color;

        if (finalScore >= 90) {
            grade = "S";
            description = "Безупречный (Высокое доверие)";
            color = "#10b981"; // Изумрудный
        } else if (finalScore >= 75) {
            grade = "A";
            description = "Надежный игрок";
            color = "#22c55e"; // Зеленый
        } else if (finalScore >= 50) {
            grade = "B";
            description = "Нейтральный (Норма)";
            color = "#eab308"; // Желтый
        } else if (finalScore >= 30) {
            grade = "C";
            description = "Подозрительный (Требует внимания)";
            color = "#f97316"; // Оранжевый
        } else {
            grade = "F";
            description = "Опасный (Высокий риск нарушений)";
            color = "#ef4444"; // Красный
        }

    return new TrustScore(finalScore, grade, description, color, java.util.List.copyOf(factors));
    }

  public record TrustScore(
      int score, String grade, String description, String color, java.util.List<String> factors) {
    public TrustScore(int score, String grade, String description, String color) {
      this(score, grade, description, color, java.util.List.of());
    }
  }
}
