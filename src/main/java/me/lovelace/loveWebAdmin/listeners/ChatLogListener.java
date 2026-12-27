package me.lovelace.loveWebAdmin.listeners;

import io.papermc.paper.event.player.AsyncChatEvent;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;

/**
 * Логирует сообщения чата игроков в базу данных для истории в профиле игрока.
 * Та же строка попадает в игровой журнал панели.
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

    // NORMAL: after login and input prompts have cancelled their lines, before chat plugins
    // (LoveChat cancels at HIGHEST). The legacy event is not handled: it would log every line twice.
    @EventHandler(priority = EventPriority.NORMAL, ignoreCancelled = true)
    public void onPaperChat(AsyncChatEvent event) {
        if (isInLoveAuthLimbo(event.getPlayer())) return;
        String msg = PlainTextComponentSerializer.plainText().serialize(event.message());
        String name = event.getPlayer().getName();
        String uuid = event.getPlayer().getUniqueId().toString();
        plugin.getLogManager().record("<" + name + "> " + msg);
        plugin.io().run(() -> plugin.getDatabaseManager().saveChatLog(name, uuid, msg));
    }
}
