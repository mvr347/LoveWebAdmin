package me.lovelace.loveWebAdmin.utils;

import java.util.*;

public final class CommandRedactor {
  private static final Set<String> SECRET =
      Set.of(
          "login",
          "l",
          "log",
          "register",
          "reg",
          "changepassword",
          "changepass",
          "cp",
          "password",
          "2fa",
          "totp",
          "привязать",
          "войти",
          "регистрация",
          "вход");

  private CommandRedactor() {}

  public static boolean isAuthCommand(String command) {
    String clean = Objects.toString(command, "").stripLeading();
    if (clean.isEmpty()) return false;
    String[] words = clean.split("\\s+", 2);
    String label = words[0].replaceFirst("^/", "");
    int colon = label.lastIndexOf(':');
    if (colon >= 0) label = label.substring(colon + 1);
    String lower = label.toLowerCase(Locale.ROOT);
    return SECRET.contains(lower)
        || lower.equals("loveauth")
        || lower.equals("lauth")
        || lower.equals("auth")
        || lower.contains("loveauth");
  }

  public static boolean isHiddenServerLogLine(String line) {
    if (line == null || line.isBlank()) return false;
    String lower = line.toLowerCase(Locale.ROOT);
    if (lower.contains("loveauth_limbo")) return true;
    String marker = "issued server command: ";
    int start = line.indexOf(marker);
    if (start >= 0) {
      String cmd = line.substring(start + marker.length());
      return isAuthCommand(cmd);
    }
    return false;
  }

  public static String redact(String command) {
    String clean = Objects.toString(command, "").stripLeading();
    String[] words = clean.split("\\s+", 2);
    String label = words[0].replaceFirst("^/", "");
    int colon = label.lastIndexOf(':');
    if (colon >= 0) label = label.substring(colon + 1);
    return (SECRET.contains(label.toLowerCase(Locale.ROOT)) || label.toLowerCase(Locale.ROOT).contains("auth"))
        ? words[0] + " [параметры скрыты]"
        : clean;
  }
  public static String redactLog(String line) {
    String marker="issued server command: ";int start=line.indexOf(marker);
    return start<0?line:line.substring(0,start+marker.length())+redact(line.substring(start+marker.length()));
  }

}
