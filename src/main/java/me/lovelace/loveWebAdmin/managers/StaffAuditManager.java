package me.lovelace.loveWebAdmin.managers;

import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.StaffCommandLog;
import me.lovelace.loveWebAdmin.models.StaffKpiRecord;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Отслеживает команды персонала, выявляет подозрительные действия
 * (выдача креатива, прав OP, изменение пермишенов, выдача валюты) и агрегирует метрики KPI.
 */
public class StaffAuditManager {

    private final LoveWebAdmin plugin;

    // Паттерны критических команд
    private static final Pattern CRITICAL_PATTERN = Pattern.compile(
        "^/?(op|deop|stop|restart|reload|plugman|sudo)\\b",
        Pattern.CASE_INSENSITIVE
    );

    // Паттерны подозрительных команд (выдача ресурсов, креатива, пермишенов)
    private static final Pattern SUSPICIOUS_PATTERN = Pattern.compile(
        "^/?(gamemode\\s+(creative|c|1)|give|eco(nomy)?\\s+give|lp\\s+(user|group).*permission|kill\\s+@)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Set<String> DEFAULT_IGNORED_COMMANDS = Set.of(
        "home", "homes", "sethome", "delhome", "spawn", "warp", "warps", "rtp", "wild", "back",
        "tpa", "tpahere", "tpaccept", "tpdeny", "tpcancel", "tpoff", "tpon",
        "msg", "tell", "w", "whisper", "m", "pm", "r", "reply", "me", "ignore", "unignore", "mail",
        "bal", "balance", "money", "pay", "shop", "ah", "auction", "trade", "sell", "buy",
        "clan", "clans", "c", "cc", "claim", "claims", "trust", "untrust",
        "rep", "behavior", "behaviour", "contracts", "contract", "quests", "quest",
        "achievements", "achievement", "marks", "mark", "duel", "duels", "hunt", "bounty", "brew",
        "craft", "ec", "enderchest", "workbench", "wb", "anvil", "hat", "sit", "lay", "crawl",
        "spin", "skin", "afk", "suicide", "help", "rules", "list", "ping", "playtime", "stats",
        "top", "baltop", "login", "register", "reg", "logout", "changepassword", "2fa", "auth",
        "lovenotify", "notify",
        "loveclaims", "loveclaimsadmin", "lca", "lc",
        "lovecontracts", "lovecontractsadmin",
        "lovebehavior", "lovebehavioradmin",
        "loveduels", "loveduelsadmin",
        "lovehunt", "lovehuntadmin",
        "loveclans", "loveclansadmin",
        "loveadaptation", "loveadaptationadmin",
        "lovebrew", "lovebrewadmin",
        "lovechatfilter", "lovewebadmin", "lwa", "loveauth", "lauth",
        "lovemarks", "loveachievements", "lovecore", "loveessential"
    );

    private static final Set<String> IGNORED_LE_SUBCOMMANDS = Set.of(
        "spawn", "home", "homes", "sethome", "delhome", "warp", "warps",
        "tpa", "tpahere", "tpaccept", "tpdeny", "tpcancel", "back", "rtp",
        "afk", "msg", "reply", "hat", "workbench", "enderchest"
    );

    public StaffAuditManager(LoveWebAdmin plugin) {
        this.plugin = plugin;
    }

    public boolean isIgnoredStaffCommand(String command) {
        if (command == null) return true;
        String clean = command.trim();
        if (clean.startsWith("/")) clean = clean.substring(1).trim();
        if (clean.isEmpty()) return true;

        if (CRITICAL_PATTERN.matcher(clean).find() || SUSPICIOUS_PATTERN.matcher(clean).find()) {
            return false;
        }

        String[] parts = clean.split("\\s+");
        String first = parts[0].toLowerCase(Locale.ROOT);
        int colon = first.indexOf(':');
        String baseCmd = colon >= 0 ? first.substring(colon + 1) : first;
        if (baseCmd.isEmpty()) return true;

        if ("le".equals(baseCmd) && parts.length >= 2) {
            return IGNORED_LE_SUBCOMMANDS.contains(parts[1].toLowerCase(Locale.ROOT));
        }

        if (DEFAULT_IGNORED_COMMANDS.contains(baseCmd)) {
            return true;
        }

        if (plugin != null && plugin.getConfig().isSet("logs.staff-command-ignore")) {
            List<String> configured = plugin.getConfig().getStringList("logs.staff-command-ignore");
            for (String entry : configured) {
                if (entry != null && entry.trim().toLowerCase(Locale.ROOT).equals(baseCmd)) {
                    return true;
                }
            }
        }

        return false;
    }

    public void processStaffCommand(String username, String command) {
        if (username == null || command == null) return;
        String clean = command.trim();
        if (clean.startsWith("/")) clean = clean.substring(1);

        boolean isCritical = CRITICAL_PATTERN.matcher(clean).find();
        boolean isSuspicious = isCritical || SUSPICIOUS_PATTERN.matcher(clean).find();
        String riskLevel = isCritical ? "CRITICAL" : (isSuspicious ? "SUSPICIOUS" : "INFO");

        plugin.getDatabaseManager().recordStaffCommand(username, clean, isSuspicious, riskLevel);

        if (isSuspicious) {
            String alert = String.format("ПОДОЗРИТЕЛЬНАЯ КОМАНДА [%s]: сотрудник %s выполнил: /%s", riskLevel, username, clean);
            plugin.getLogManager().logWebAction(username, alert);
        }
    }

    public List<StaffCommandLog> getLogs(int limit, int offset, boolean suspiciousOnly, String staffFilter) {
        return plugin.getDatabaseManager().getStaffCommandLogs(limit, offset, suspiciousOnly, staffFilter);
    }

    public List<StaffKpiRecord> getKpiStats() {
        return plugin.getDatabaseManager().getStaffKpiStats();
    }

    public void recordAction(String actor, String action) {
        plugin.getLogManager().logWebAction(actor, action);
    }
}
