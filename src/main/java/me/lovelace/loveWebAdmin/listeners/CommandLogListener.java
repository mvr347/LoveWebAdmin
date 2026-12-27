package me.lovelace.loveWebAdmin.listeners;

import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.WebAdmin;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerCommandPreprocessEvent;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Перехватывает команды веб-админов в игре и пишет их в web_logs.
 * Список ников веб-админов кэшируется в памяти и обновляется при изменении состава админов.
 */
public class CommandLogListener implements Listener {

    private final LoveWebAdmin plugin;
    private final Set<String> adminUsernamesCache = ConcurrentHashMap.newKeySet();

    public CommandLogListener(LoveWebAdmin plugin) {
        this.plugin = plugin;
        refreshCache();
    }

    public void refreshCache() {
        plugin.io().run(() -> {
            Set<String> usernames = plugin.getDatabaseManager().getAllAdmins().stream()
                .map(WebAdmin::username)
                .map(String::toLowerCase)
                .collect(Collectors.toSet());
            adminUsernamesCache.clear();
            adminUsernamesCache.addAll(usernames);
        });
    }

    private boolean isInLoveAuthLimbo(org.bukkit.entity.Player player) {
        if (player == null) return false;
        try {
            if ("loveauth_limbo".equalsIgnoreCase(player.getWorld().getName())) return true;
        } catch (Throwable ignored) {}
        try {
            var auth = org.bukkit.Bukkit.getPluginManager().getPlugin("LoveAuth");
            if (auth != null && auth.isEnabled()) {
                var limbo = auth.getClass().getMethod("getLimboManager").invoke(auth);
                if (limbo != null) {
                    for (String method : new String[]{"isInLimbo", "isTeleportBypassed"}) {
                        try {
                            if (Boolean.TRUE.equals(limbo.getClass().getMethod(method, java.util.UUID.class).invoke(limbo, player.getUniqueId()))) {
                                return true;
                            }
                        } catch (NoSuchMethodException ignored) {}
                    }
                }
            }
        } catch (Throwable ignored) {}
        return false;
    }

    @EventHandler
    public void onPlayerCommand(PlayerCommandPreprocessEvent event) {
        if (isInLoveAuthLimbo(event.getPlayer())) return;
        String playerName = event.getPlayer().getName();
        String message = event.getMessage();
        if (me.lovelace.loveWebAdmin.utils.CommandRedactor.isAuthCommand(message)) return;
        if (message != null && message.startsWith("/")) {
            String cmdOnly = message.substring(1).split("\\s+",2)[0];
            plugin.getLogManager().record(playerName + " issued server command: "
                    + me.lovelace.loveWebAdmin.utils.CommandRedactor.redact(message.substring(1)).replaceFirst("^/?", "/"));
            plugin.io().run(() -> {
                plugin.getDatabaseManager().recordCommandExecution(cmdOnly);
            });
        }

        if (!adminUsernamesCache.contains(playerName.toLowerCase())) return;

        String command = me.lovelace.loveWebAdmin.utils.CommandRedactor.redact(event.getMessage().substring(1));
        if (plugin.getStaffAuditManager() != null
                && plugin.getStaffAuditManager().isIgnoredStaffCommand(command)) {
            return;
        }
        if (plugin.getStaffAuditManager() != null) {
            plugin.io().run(() -> {
                plugin.getStaffAuditManager().processStaffCommand(playerName, command);
            });
        }
    }
}
