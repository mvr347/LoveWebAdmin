package me.lovelace.loveWebAdmin.listeners;

import io.papermc.paper.event.player.AsyncChatEvent;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.AsyncPlayerChatEvent;

/**
 * Логирует сообщения чата игроков в базу данных для истории в профиле игрока.
 * Поддерживает как Paper AsyncChatEvent, так и обычный AsyncPlayerChatEvent.
 */
public class ChatLogListener implements Listener {

    private final LoveWebAdmin plugin;

    public ChatLogListener(LoveWebAdmin plugin) {
        this.plugin = plugin;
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

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onPaperChat(AsyncChatEvent event) {
        if (isInLoveAuthLimbo(event.getPlayer())) return;
        String msg = PlainTextComponentSerializer.plainText().serialize(event.message());
        plugin.io().run(() -> {
            plugin.getDatabaseManager().saveChatLog(
                event.getPlayer().getName(),
                event.getPlayer().getUniqueId().toString(),
                msg
            );
        });
    }

    @SuppressWarnings("deprecation")
    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onLegacyChat(AsyncPlayerChatEvent event) {
        if (isInLoveAuthLimbo(event.getPlayer())) return;
        String msg = event.getMessage();
        plugin.io().run(() -> {
            plugin.getDatabaseManager().saveChatLog(
                event.getPlayer().getName(),
                event.getPlayer().getUniqueId().toString(),
                msg
            );
        });
    }
}
