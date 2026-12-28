package me.lovelace.loveWebAdmin.web.handlers;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.managers.CoreConfigRedactor;
import me.lovelace.loveWebAdmin.models.Permission;
import org.bukkit.Server;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Read-only page about the server core. On Soulshale (Rust) it also shows soulshale.toml without secrets. */
public class ApiCoreHandler extends ApiHandlerSupport {
    private static final int MAX_CONFIG_BYTES = 256 * 1024;

    public ApiCoreHandler(LoveWebAdmin plugin) {
        super(plugin);
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        if (requirePermission(req, resp, Permission.VIEW_CORE).isEmpty()) return;
        try {
            Map<String, Object> info = plugin.main().call(this::coreInfo).get();
            info.put("config", readConfig(Path.of("soulshale.toml")));
            sendSuccess(resp, info);
        } catch (Exception e) {
            plugin.getLogger().warning("Не удалось получить сведения о ядре: " + e.getMessage());
            sendError(resp, 500, "Внутренняя ошибка сервера");
        }
    }

    private Map<String, Object> coreInfo() {
        Server server = plugin.getServer();
        Runtime runtime = Runtime.getRuntime();
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("name", server.getName());
        info.put("soulshale", server.getName().toLowerCase(Locale.ROOT).contains("soulshale"));
        info.put("version", server.getVersion());
        info.put("minecraft", server.getMinecraftVersion());
        info.put("java", System.getProperty("java.version"));
        info.put("uptime", plugin.getUptimeSeconds());
        info.put("tps", Math.round(server.getTPS()[0] * 100) / 100.0);
        info.put("mspt", Math.round(server.getAverageTickTime() * 10) / 10.0);
        info.put("usedMb", (runtime.totalMemory() - runtime.freeMemory()) / (1024 * 1024));
        info.put("maxMb", runtime.maxMemory() / (1024 * 1024));
        return info;
    }

    private Map<String, Object> readConfig(Path file) throws IOException {
        Map<String, Object> config = new LinkedHashMap<>();
        boolean present = Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS);
        config.put("present", present);
        if (!present) return config;
        if (Files.size(file) > MAX_CONFIG_BYTES) {
            config.put("tooLarge", true);
            return config;
        }
        config.put("text", CoreConfigRedactor.redact(new String(Files.readAllBytes(file), StandardCharsets.UTF_8)));
        return config;
    }
}
