package me.lovelace.loveWebAdmin.web.handlers;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.File;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.Base64;
import java.util.UUID;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.entity.Player;

/**
 * Resolves a player's Minecraft avatar URL, prioritizing LoveEssential's stored skin
 * (`plugins/LoveEssential/loveessential.db` -> `profile` table, key `loveessential.skin`)
 * and online Paper PlayerProfile textures before falling back to mc-heads.net by username.
 */
public class ApiAvatarHandler extends HttpServlet {
  private final LoveWebAdmin plugin;

  public ApiAvatarHandler(LoveWebAdmin plugin) {
    this.plugin = plugin;
  }

  @Override
  protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
    String path = req.getPathInfo();
    String name = path != null && path.length() > 1 ? path.substring(1).trim() : "";
    if (name.isEmpty() || name.contains("/") || name.contains("..")) {
      resp.sendError(HttpServletResponse.SC_BAD_REQUEST);
      return;
    }

    String target = resolveSkinTarget(name);
    String encoded = URLEncoder.encode(target, StandardCharsets.UTF_8).replace("+", "%20");
    resp.setHeader("Cache-Control", "public, max-age=300");
    resp.sendRedirect("https://mc-heads.net/avatar/" + encoded);
  }

  private String resolveSkinTarget(String name) {
    try {
      Player online = Bukkit.getPlayerExact(name);
      if (online != null) {
        String fromProfile = extractHashFromProfile(online);
        if (fromProfile != null) return fromProfile;
      }

      OfflinePlayer offline = online != null ? online : Bukkit.getOfflinePlayerIfCached(name);
      UUID uuid = offline != null ? offline.getUniqueId() : null;
      if (uuid != null) {
        String fromDb = lookupLoveEssentialSkin(uuid.toString());
        if (fromDb != null) return fromDb;
      }
    } catch (Throwable ignored) {
      // Fall back to username lookup if Bukkit/DB is unavailable
    }
    return name;
  }

  private String extractHashFromProfile(Player player) {
    try {
      for (var prop : player.getPlayerProfile().getProperties()) {
        if ("textures".equals(prop.getName()) && prop.getValue() != null) {
          String hash = extractTextureHashFromBase64(prop.getValue());
          if (hash != null) return hash;
        }
      }
    } catch (Throwable ignored) {
    }
    return null;
  }

  private String lookupLoveEssentialSkin(String uuid) {
    File pluginsDir = plugin.getDataFolder().getParentFile();
    if (pluginsDir == null) return null;
    File dbFile = new File(new File(pluginsDir, "LoveEssential"), "loveessential.db");
    if (!dbFile.isFile()) return null;

    String url = "jdbc:sqlite:" + dbFile.getAbsolutePath() + "?mode=ro";
    try (Connection conn = DriverManager.getConnection(url);
        PreparedStatement ps =
            conn.prepareStatement(
                "SELECT value FROM profile WHERE player = ? AND key = 'loveessential.skin' LIMIT 1")) {
      ps.setString(1, uuid);
      try (ResultSet rs = ps.executeQuery()) {
        if (!rs.next()) return null;
        String val = rs.getString(1);
        if (val == null || val.isBlank()) return null;
        String[] lines = val.split("\n");
        if (lines.length >= 2 && !lines[1].isBlank()) {
          String hash = extractTextureHashFromBase64(lines[1].trim());
          if (hash != null) return hash;
        }
        if (lines.length >= 1 && !lines[0].isBlank()) {
          return lines[0].trim();
        }
      }
    } catch (Throwable ignored) {
    }
    return null;
  }

  static String extractTextureHashFromBase64(String base64) {
    try {
      String json = new String(Base64.getDecoder().decode(base64), StandardCharsets.UTF_8);
      JsonObject root = JsonParser.parseString(json).getAsJsonObject();
      JsonObject textures = root.getAsJsonObject("textures");
      if (textures == null) return null;
      JsonObject skin = textures.getAsJsonObject("SKIN");
      if (skin == null || !skin.has("url")) return null;
      String skinUrl = skin.get("url").getAsString();
      int slash = skinUrl.lastIndexOf('/');
      if (slash >= 0 && slash + 1 < skinUrl.length()) {
        return skinUrl.substring(slash + 1);
      }
    } catch (Throwable ignored) {
    }
    return null;
  }
}
