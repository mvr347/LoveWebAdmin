package me.lovelace.loveWebAdmin.web.handlers;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import me.lovelace.loveWebAdmin.LoveWebAdmin;
import me.lovelace.loveWebAdmin.models.Permission;

/**
 * Hides handled reports, appeals and support requests from the panel lists. Nothing is deleted: the
 * case keeps its history and can be returned at any time.
 *
 * <pre>
 * GET  /api/archive?kind=report|appeal|support   ids in the archive
 * POST /api/archive {kind, id, archived}
 * </pre>
 */
public final class ApiArchiveHandler extends ApiHandlerSupport {
  public ApiArchiveHandler(LoveWebAdmin plugin) {
    super(plugin);
  }

  private static Permission view(String kind) {
    return switch (kind) {
      case "report", "support" -> Permission.VIEW_REPORTS;
      case "appeal" -> Permission.VIEW_APPEALS;
      default -> null;
    };
  }

  private static Permission manage(String kind) {
    return switch (kind) {
      case "report", "support" -> Permission.MANAGE_REPORTS;
      case "appeal" -> Permission.MANAGE_APPEALS;
      default -> null;
    };
  }

  @Override
  protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
    String kind = String.valueOf(req.getParameter("kind"));
    Permission permission = view(kind);
    if (permission == null) {
      sendError(resp, 400, "Неизвестный вид записи");
      return;
    }
    if (requirePermission(req, resp, permission).isEmpty()) return;
    sendSuccess(resp, plugin.getDatabaseManager().archivedIds(kind));
  }

  @Override
  protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
    Map<String, Object> body = readJsonBody(req);
    String kind = String.valueOf(body.get("kind"));
    Permission permission = manage(kind);
    if (permission == null || !(body.get("id") instanceof Number number) || number.intValue() <= 0) {
      sendError(resp, 400, "Неизвестная запись");
      return;
    }
    var session = requirePermission(req, resp, permission);
    if (session.isEmpty()) return;
    boolean archived = Boolean.TRUE.equals(body.get("archived"));
    String actor = session.get().adminUsername();
    if (!plugin.getDatabaseManager().setArchived(kind, number.intValue(), archived, actor)) {
      sendError(resp, 500, "Не удалось изменить архив");
      return;
    }
    plugin
        .getLogManager()
        .logWebAction(
            actor,
            (archived ? "Убрал в архив " : "Вернул из архива ") + kind + " #" + number.intValue());
    sendSuccess(resp, Map.of("archived", archived));
  }
}
