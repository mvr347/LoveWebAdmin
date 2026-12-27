package me.lovelace.loveWebAdmin.web.handlers;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.Permission;
import me.lovelace.loveWebAdmin.models.WebSession;
import net.kyori.adventure.text.Component;
import org.bukkit.Bukkit;
import org.bukkit.GameMode;
import org.bukkit.entity.Player;

/**
 * Профили и управление игроками: GET /api/players/search?q= — поиск игроков GET /api/players/{name}
 * — полный профиль GET /api/players/{name}/chat — расширенная история чата игрока GET
 * /api/players/{name}/inventory — живой инвентарь и эндер-сундук GET /api/players/{name}/alts —
 * поиск твинков и связанных аккаунтов (IP Graph) POST /api/players/{name}/action — интерактивные
 * действия (heal, feed, gamemode, teleport_spawn, freeze, unfreeze, kick, remove_item,
 * clear_inventory)
 */
public class ApiPlayersHandler extends ApiHandlerSupport {

  public ApiPlayersHandler(LoveWebAdmin plugin) {
    super(plugin);
  }

  @Override
  protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
    Optional<WebSession> sessionOpt = requireSession(req, resp);
    if (sessionOpt.isEmpty()) return;
    String pathInfo = req.getPathInfo();
    boolean suggestions="/search".equals(pathInfo);
    if(!hasPermission(sessionOpt.get(),Permission.VIEW_PLAYERS) && !(suggestions&&hasPermission(sessionOpt.get(),Permission.MANAGE_LOVEAUTH))){sendError(resp,403,"Нет права просмотра игроков");return;}
    if (pathInfo == null
        || pathInfo.isEmpty()
        || "/".equals(pathInfo)
        || "/all".equals(pathInfo)
        || "/search".equals(pathInfo)) {
      String query = req.getParameter("q");
      if (query == null) query = "";
      int limit = parseIntOrDefault(req.getParameter("limit"), 50);
      if(limit<1||limit>100||query.length()>128){sendError(resp,400,"Укажите до 100 игроков и поисковый запрос до 128 символов");return;}
      List<Map<String, Object>> list =
          plugin.getDatabaseManager().searchPlayers(query.trim(), limit);
      Set<String> online = plugin.main().call(() -> Bukkit.getOnlinePlayers().stream()
          .map(p -> p.getName().toLowerCase(Locale.ROOT)).collect(Collectors.toSet())).join();
      list.forEach(row -> row.put("isOnline", online.contains(String.valueOf(row.get("name")).toLowerCase(Locale.ROOT))));
      if(!hasPermission(sessionOpt.get(),Permission.VIEW_PLAYERS))list=list.stream().map(row->Map.<String,Object>of("name",row.get("name"),"isOnline",row.get("isOnline"))).toList();
      sendSuccess(resp, list);
      return;
    }

    String cleanPath = pathInfo.startsWith("/") ? pathInfo.substring(1) : pathInfo;

    if (cleanPath.contains("/chat")) {
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/chat"));
      int limit = parseIntOrDefault(req.getParameter("limit"), 50);
      List<Map<String, Object>> chat =
          plugin.getDatabaseManager().getPlayerChatLogs(playerName, limit);
      sendSuccess(resp, chat);
      return;
    }

    if (cleanPath.contains("/inventory")) {
      if (!hasPermission(sessionOpt.get(), Permission.VIEW_PLAYER_INVENTORY)) {
        sendError(resp, 403, "Нет права просмотра инвентаря");
        return;
      }
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/inventory"));
      Player player =
          plugin
              .main()
              .call(
                  () -> {
                    Player found = Bukkit.getPlayerExact(playerName);
                    return found != null && found.isOnline() ? found : null;
                  })
              .join();
      if (player == null) {
        sendError(resp, 404, "Игрок не в сети или не найден");
        return;
      }
      try {
        Map<String, Object> invData =
            plugin.getPlayerInventoryManager().getInventoryData(player).get();
        sendSuccess(resp, invData);
      } catch (Exception e) {
        sendError(resp, 500, "Ошибка получения инвентаря: " + e.getMessage());
      }
      return;
    }

    if (cleanPath.contains("/alts")) {
      if (!hasPermission(sessionOpt.get(), Permission.VIEW_PLAYER_IP)) {
        sendError(resp, 403, "Нет права просмотра связей IP");
        return;
      }
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/alts"));
      Map<String, Object> alts = plugin.getDatabaseManager().getAssociatedAccounts(playerName);
      sendSuccess(resp, alts);
      return;
    }

    if (cleanPath.contains("/notes")) {
      req.setAttribute("lwa.permission", Permission.MANAGE_PLAYERS.name());
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/notes"));
      List<Map<String, Object>> notes = plugin.getDatabaseManager().getPlayerStaffNotes(playerName);
      sendSuccess(resp, notes);
      return;
    }

    if (cleanPath.endsWith("/confiscated")) {
      if (!hasPermission(sessionOpt.get(), Permission.RESTORE_ITEMS)) {
        sendError(resp, 403, "Нет права возврата вещей");
        return;
      }
      String name = cleanPath.substring(0, cleanPath.indexOf("/confiscated"));
      var record = plugin.getDatabaseManager().getPlayerStats(name);
      if (record.isEmpty()) {
        sendError(resp, 404, "Игрок не найден");
        return;
      }
      try {
        sendSuccess(resp, plugin.moderation().evidenceList(record.get().get("uuid").toString()));
      } catch (java.sql.SQLException e) {
        throw new IllegalStateException(e);
      }
      return;
    }
    if (cleanPath.endsWith("/behavior")) {
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/behavior"));
      TargetPlayer target = resolveTargetPlayer(playerName);
      if (target == null) {
        sendError(resp, 404, "Игрок не найден в данных сервера");
        return;
      }
      var bridge = plugin.getPlayerProfileManager().getBehaviorBridge();
      Map<String, Object> result = new LinkedHashMap<>();
      result.put("name", target.name());
      result.put("uuid", target.uuid().toString());
      result.put("behavior", bridge.getPlayerBehavior(target.uuid()));
      result.put("history", bridge.getRepHistory(target.uuid(), 30));
      sendSuccess(resp, result);
      return;
    }
    // Запрос полного профиля
    String playerName = cleanPath;
    if (playerName.isBlank()) {
      sendError(resp, 400, "Укажите имя игрока");
      return;
    }

    Map<String, Object> profile = plugin.getPlayerProfileManager().getFullProfile(playerName);
    if (!hasPermission(sessionOpt.get(), Permission.VIEW_PLAYER_IP)) profile.remove("ip");
    sendSuccess(resp, profile);
  }

  @Override
  protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
    Optional<WebSession> sessionOpt = requireSession(req, resp);
    if (sessionOpt.isEmpty()) return;
    WebSession session = sessionOpt.get();

    String pathInfo = req.getPathInfo();
    if (pathInfo == null) {
      sendError(resp, 400, "Неверный путь запроса");
      return;
    }

    String cleanPath = pathInfo.startsWith("/") ? pathInfo.substring(1) : pathInfo;

    if (cleanPath.contains("/notes")) {
      if (!hasPermission(session, Permission.MANAGE_PLAYERS)) {
        sendError(resp, 403, "Нет права добавления заметок");
        return;
      }
      req.setAttribute("lwa.permission", Permission.MANAGE_PLAYERS.name());
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/notes"));
      Map<String, Object> body = readJsonBody(req);
      String note = stringOrNull(body.get("note"));
      if (note == null || note.trim().isBlank()) {
        sendError(resp, 400, "Текст заметки не может быть пустым");
        return;
      }
      plugin
          .getDatabaseManager()
          .addPlayerStaffNote(playerName, session.adminUsername(), note.trim());
      plugin
          .getLogManager()
          .logWebAction(session.adminUsername(), "Добавил заметку для игрока " + playerName);
      sendSuccess(resp, Map.of("message", "Заметка успешно сохранена"));
      return;
    }

    if (cleanPath.endsWith("/behavior")) {
      if (!hasPermission(session, Permission.MANAGE_BEHAVIOR)) {
        sendError(resp, 403, "Нет права управления порядочностью игрока");
        return;
      }
      req.setAttribute("lwa.permission", Permission.MANAGE_BEHAVIOR.name());
      String playerName = cleanPath.substring(0, cleanPath.indexOf("/behavior"));
      TargetPlayer target = resolveTargetPlayer(playerName);
      if (target == null) {
        sendError(resp, 404, "Игрок не найден в данных сервера");
        return;
      }
      Map<String, Object> body = readJsonBody(req);
      String action = stringOrNull(body.get("action"));
      String scale = stringOrNull(body.get("scale"));
      String reason = stringOrNull(body.get("reason"));
      if (reason != null && reason.trim().length() > 200) {
        sendError(resp, 400, "Причина не должна превышать 200 символов");
        return;
      }
      int amount = 0;
      if (body.get("amount") instanceof Number num) {
        amount = num.intValue();
      } else if (body.get("amount") != null) {
        amount = parseIntOrDefault(String.valueOf(body.get("amount")), -1);
      }
      try {
        var bridge = plugin.getPlayerProfileManager().getBehaviorBridge();
        Map<String, Object> updated =
            bridge.adjustBehavior(
                plugin,
                target.uuid(),
                target.name(),
                scale,
                action,
                amount,
                session.adminUsername(),
                reason);
        String logMsg =
            switch (action == null ? "" : action.toLowerCase(java.util.Locale.ROOT)) {
              case "unmute" -> "Снял авто-мут порядочности игроку " + target.name();
              case "set" ->
                  "Установил " + scale + " игроку " + target.name() + " на " + amount;
              case "remove" ->
                  "Снял " + amount + " очков (" + scale + ") игроку " + target.name();
              default ->
                  "Добавил " + amount + " очков (" + scale + ") игроку " + target.name();
            };
        if (reason != null && !reason.isBlank()) {
          logMsg += " (" + reason.trim() + ")";
        }
        plugin.getLogManager().logWebAction(session.adminUsername(), logMsg);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Порядочность игрока обновлена");
        out.put("behavior", updated);
        out.put("history", bridge.getRepHistory(target.uuid(), 30));
        sendSuccess(resp, out);
      } catch (IllegalArgumentException e) {
        sendError(resp, 400, e.getMessage());
      } catch (IllegalStateException e) {
        sendError(resp, 503, e.getMessage());
      }
      return;
    }

    if (!cleanPath.contains("/action")) {
      sendError(resp, 404, "Действие не найдено");
      return;
    }

    String playerName = cleanPath.substring(0, cleanPath.indexOf("/action"));
    Player player =
        plugin
            .main()
            .call(
                () -> {
                  Player found = Bukkit.getPlayerExact(playerName);
                  return found != null && found.isOnline() ? found : null;
                })
            .join();
    if (player == null) {
      sendError(resp, 404, "Игрок не в сети или не найден");
      return;
    }

    Map<String, Object> body = readJsonBody(req);
    String action = stringOrNull(body.get("action"));
    if (action == null || action.isBlank()) {
      sendError(resp, 400, "Не указано действие (action)");
      return;
    }

    Permission needed =
        switch (action.toLowerCase(java.util.Locale.ROOT)) {
          case "remove_item", "clear_inventory" -> Permission.CONFISCATE_ITEMS;
          case "restore_item" -> Permission.RESTORE_ITEMS;
          case "freeze", "unfreeze" -> Permission.FREEZE_PLAYERS;
          case "gamemode" -> Permission.CHANGE_GAMEMODE;
          case "teleport_spawn" -> Permission.TELEPORT_PLAYERS;
          case "kick" -> Permission.KICK_PLAYERS;
          case "kill" -> Permission.KILL_PLAYERS;
          default -> Permission.MANAGE_PLAYERS;
        };
    if (!hasPermission(session, needed)) {
      sendError(resp, 403, "Недостаточно прав для этого действия");
      return;
    }
    req.setAttribute("lwa.permission", needed.name());
    try {
      switch (action.toLowerCase()) {
        case "heal" -> {
          plugin
              .main()
              .call(
                  () -> {
                    me.lovelace.loveWebAdmin.integration.GameplayPolicy.check(player);
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    player.setHealth(player.getMaxHealth());
                    player.setFoodLevel(20);
                    player.sendMessage(
                        Component.text(
                            "§a[WebAdmin] Ваше здоровье и сытость были восстановлены"
                                + " администратором."));
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(), "Восстановил здоровье игроку " + player.getName());
          sendSuccess(resp, Map.of("message", "Здоровье игрока восстановлено"));
        }
        case "feed" -> {
          plugin
              .main()
              .call(
                  () -> {
                    me.lovelace.loveWebAdmin.integration.GameplayPolicy.check(player);
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    player.setFoodLevel(20);
                    player.setSaturation(20f);
                    player.sendMessage(
                        Component.text(
                            "§a[WebAdmin] Ваша сытость была восстановлена администратором."));
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(), "Восстановил сытость игроку " + player.getName());
          sendSuccess(resp, Map.of("message", "Сытость игрока восстановлена"));
        }
        case "gamemode" -> {
          String modeStr = stringOrNull(body.get("gameMode"));
          if (modeStr == null) {
            sendError(resp, 400, "Не указан игровой режим");
            return;
          }
          GameMode gm;
          try {
            gm = GameMode.valueOf(modeStr.toUpperCase());
          } catch (IllegalArgumentException e) {
            sendError(resp, 400, "Недопустимый игровой режим: " + modeStr);
            return;
          }
          plugin
              .main()
              .call(
                  () -> {
                    me.lovelace.loveWebAdmin.integration.GameplayPolicy.check(player);
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    player.setGameMode(gm);
                    player.sendMessage(
                        Component.text("§e[WebAdmin] Ваш игровой режим изменён на " + gm.name()));
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(),
                  "Изменил режим игры " + player.getName() + " на " + gm.name());
          sendSuccess(resp, Map.of("message", "Режим игры изменён на " + gm.name()));
        }
        case "teleport_spawn" -> {
          plugin
              .main()
              .call(
                  () -> {
                    me.lovelace.loveWebAdmin.integration.GameplayPolicy.check(player);
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    if (!Bukkit.dispatchCommand(player, "loveessential:le spawn"))
                      throw new IllegalArgumentException("Команда спавна LoveEssential недоступна");
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(),
                  "Телепортировал игрока " + player.getName() + " на спавн");
          sendSuccess(resp, Map.of("message", "Запрос телепортации передан LoveEssential"));
        }
        case "freeze" -> {
          plugin
              .main()
              .call(
                  () -> {
                    plugin.getFreezeManager().setFrozen(player, true, session.adminUsername());
                    return true;
                  })
              .join();
          sendSuccess(resp, Map.of("message", "Игрок заморожен для проверки", "isFrozen", true));
        }
        case "unfreeze" -> {
          plugin
              .main()
              .call(
                  () -> {
                    plugin.getFreezeManager().setFrozen(player, false, session.adminUsername());
                    return true;
                  })
              .join();
          sendSuccess(resp, Map.of("message", "Игрок разморожен", "isFrozen", false));
        }
        case "kick" -> {
          String reason = stringOrNull(body.get("reason"));
          if (reason == null || reason.isBlank())
            reason = "Кикнут администратором через веб-панель";
          final String finalReason = reason;
          plugin
              .main()
              .call(
                  () -> {
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    player.kick(Component.text("§c[WebAdmin] " + finalReason));
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(),
                  "Кикнул игрока " + player.getName() + " по причине: " + reason);
          sendSuccess(resp, Map.of("message", "Игрок кикнут с сервера"));
        }
        case "remove_item" -> {
          String reason = stringOrNull(body.get("reason"));
          if (reason == null || reason.trim().length() < 5 || reason.length() > 2000) {
            sendError(resp, 400, "Укажите причину изъятия (от 5 до 2000 символов)");
            return;
          }
          String container = stringOrNull(body.get("container"));
          int slot = parseIntOrDefault(String.valueOf(body.get("slot")), -1);
          if (container == null || slot < 0) {
            sendError(resp, 400, "Укажите container и slot");
            return;
          }
          boolean removed =
              plugin
                  .getPlayerInventoryManager()
                  .removeItem(
                      player,
                      container,
                      slot,
                      session.adminUsername(),
                      stringOrNull(body.get("fingerprint")), reason.trim())
                  .get();
          if (removed) {
            plugin
                .getLogManager()
                .logWebAction(
                    session.adminUsername(),
                    "Причина изъятия у " + playerName + ": " + reason.trim());
            sendSuccess(resp, Map.of("message", "Предмет успешно изъят"));
          } else {
            sendError(
                resp, 400, "Состояние игрока или предмета изменилось. Обновите снимок инвентаря");
          }
        }
        case "restore_item" -> {
          boolean restored =
              plugin
                  .getPlayerInventoryManager()
                  .restore(player, stringOrNull(body.get("id")), session.adminUsername())
                  .join();
          if (!restored) {
            sendError(resp, 409, "Предмет недоступен, игрок вышел или нет свободного места");
            return;
          }
          sendSuccess(resp, Map.of("message", "Предмет возвращён"));
        }
        case "clear_inventory" -> {
          var roleOpt = plugin.getDatabaseManager().getRoleById(session.roleId());
          boolean isHighRole =
              roleOpt.isPresent()
                  && (roleOpt.get().isOwner()
                      || "Управляющий".equalsIgnoreCase(roleOpt.get().name()));
          if (!isHighRole) {
            sendError(
                resp, 403, "Очистка инвентаря разрешена только для высших ролей (Управляющий)");
            return;
          }
          boolean cleared =
              plugin
                  .getPlayerInventoryManager()
                  .clearInventory(player, session.adminUsername())
                  .get();
          if (cleared) {
            sendSuccess(resp, Map.of("message", "Инвентарь игрока очищен"));
          } else {
            sendError(resp, 400, "Не удалось очистить инвентарь");
          }
        }
        case "kill" -> {
          plugin
              .main()
              .call(
                  () -> {
                    me.lovelace.loveWebAdmin.integration.GameplayPolicy.check(player);
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    player.setHealth(0.0);
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(session.adminUsername(), "Убил игрока " + player.getName());
          sendSuccess(resp, Map.of("message", "Игрок убит"));
        }
        case "message" -> {
          String msg = stringOrNull(body.get("message"));
          if (msg == null || msg.isBlank()) {
            sendError(resp, 400, "Укажите текст сообщения");
            return;
          }
          plugin
              .main()
              .call(
                  () -> {
                    if (!player.isOnline())
                      throw new IllegalArgumentException("Игрок вышел с сервера");
                    player.sendMessage(
                        Component.text("§d[Персонал " + session.adminUsername() + "] §f" + msg));
                    return true;
                  })
              .get();
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(),
                  "Отправил сообщение игроку " + player.getName() + ": " + msg);
          sendSuccess(resp, Map.of("message", "Сообщение отправлено"));
        }
        case "mute" -> {
          String reason = stringOrNull(body.get("reason"));
          if (reason == null || reason.isBlank()) reason = "Нарушение правил общения";
          final String finalMuteReason = reason;
          boolean cmdDispatched =
              plugin
                  .main()
                  .call(
                      () -> {
                        if (!player.isOnline())
                          throw new IllegalArgumentException("Игрок вышел с сервера");
                        try {
                          boolean ok =
                              Bukkit.dispatchCommand(
                                  Bukkit.getConsoleSender(),
                                  "mute " + player.getName() + " " + finalMuteReason);
                          player.sendMessage(
                              Component.text(
                                  "§c[WebAdmin] Вы получили блокировку чата. Причина: "
                                      + finalMuteReason));
                          return ok;
                        } catch (Exception ex) {
                          return false;
                        }
                      })
                  .get();
          if (!cmdDispatched) {
            sendError(
                resp, 422, "Команда /mute не поддерживается или не зарегистрирована на сервере");
            return;
          }
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(),
                  "Замутил игрока " + player.getName() + " по причине: " + reason);
          sendSuccess(resp, Map.of("message", "Игрок замучен"));
        }
        case "vanish" -> {
          boolean cmdDispatched =
              plugin
                  .main()
                  .call(
                      () -> {
                        me.lovelace.loveWebAdmin.integration.GameplayPolicy.check(player);
                        if (!player.isOnline())
                          throw new IllegalArgumentException("Игрок вышел с сервера");
                        try {
                          return Bukkit.dispatchCommand(player, "loveessential:le vanish toggle");
                        } catch (Exception ex) {
                          return false;
                        }
                      })
                  .get();
          if (!cmdDispatched) {
            sendError(resp, 422, "Команда vanish LoveEssential недоступна");
            return;
          }
          plugin
              .getLogManager()
              .logWebAction(
                  session.adminUsername(), "Переключил режим Vanish игроку " + player.getName());
          sendSuccess(
              resp, Map.of("message", "Запрос переключения невидимости передан LoveEssential"));
        }
        default -> sendError(resp, 400, "Неизвестное действие: " + action);
      }
    } catch (Exception e) {
      plugin
          .getLogger()
          .warning("Ошибка выполнения действия над игроком " + playerName + ": " + e.getMessage());
      Throwable cause = e;
      while ((cause instanceof java.util.concurrent.CompletionException
              || cause instanceof java.util.concurrent.ExecutionException)
          && cause.getCause() != null) cause = cause.getCause();
      if (cause instanceof IllegalArgumentException) sendError(resp, 409, cause.getMessage());
      else sendError(resp, 500, "Операция не выполнена. Проверьте журнал сервера");
    }
  }

  @Override
  protected void doDelete(HttpServletRequest req, HttpServletResponse resp) throws IOException {
    Optional<WebSession> sessionOpt = requirePermission(req, resp, Permission.MANAGE_PLAYERS);
    if (sessionOpt.isEmpty()) return;

    String pathInfo = req.getPathInfo();
    if (pathInfo != null && pathInfo.contains("/notes/")) {
      String idStr = pathInfo.substring(pathInfo.lastIndexOf('/') + 1);
      try {
        int id = Integer.parseInt(idStr);
        plugin.getDatabaseManager().deletePlayerStaffNote(id);
        plugin
            .getLogManager()
            .logWebAction(sessionOpt.get().adminUsername(), "Удалил заметку #" + id);
        sendSuccess(resp, Map.of("message", "Заметка удалена"));
        return;
      } catch (NumberFormatException ignored) {
      }
    }
    sendError(resp, 404, "Не найдено");
  }

  private record TargetPlayer(UUID uuid, String name) {}

  private TargetPlayer resolveTargetPlayer(String playerNameOrUuid) {
    if (playerNameOrUuid == null || playerNameOrUuid.isBlank()) return null;
    String requested = playerNameOrUuid.trim();
    var stored = plugin.getDatabaseManager().getPlayerStats(requested);
    UUID known = null;
    try {
      known = UUID.fromString(requested);
    } catch (IllegalArgumentException ignored) {
    }
    if (known == null && stored.isPresent() && stored.get().get("uuid") != null) {
      try {
        known = UUID.fromString(stored.get().get("uuid").toString());
      } catch (IllegalArgumentException ignored) {
      }
    }
    final UUID lookupId = known;
    if (Bukkit.getServer() != null && plugin.main() != null) {
      TargetPlayer live =
          plugin
              .main()
              .call(
                  () -> {
                    Player p =
                        lookupId == null
                            ? Bukkit.getPlayerExact(requested)
                            : Bukkit.getPlayer(lookupId);
                    if (p != null && p.isOnline()) {
                      return new TargetPlayer(p.getUniqueId(), p.getName());
                    }
                    return null;
                  })
              .join();
      if (live != null) return live;
    }
    if (known != null) {
      String name =
          stored.isPresent() && stored.get().get("name") != null
              ? stored.get().get("name").toString()
              : requested;
      return new TargetPlayer(known, name);
    }
    return null;
  }
}
