package me.lovelace.loveWebAdmin.integration;

import java.util.List;
import java.util.Locale;
import me.lovelace.loveWebAdmin.database.ModerationStore;

/**
 * Removes direct messages that nobody pressed "Прочитано" on. Discord does not report reading, so
 * notices live for a day and decisions, bans and punishments for three, then the bot deletes them.
 */
final class DirectMessageCleanup {
  static final long INFO_SECONDS = 24 * 3600L;
  static final long DECISION_SECONDS = 72 * 3600L;
  private static final List<String> DECISION_MARKS =
      List.of("ban", "decision", "resolved", "punish", "mute", "kick", "appeal-result");

  /** What the bot can do with one stored message. */
  interface Remover {
    /** @return true when the message is gone (deleted now or already deleted). */
    boolean remove(String recipient, String messageId) throws Exception;
  }

  private DirectMessageCleanup() {}

  /** Lifetime of the message a delivery with this key produced. */
  static long lifetime(String eventKey, long infoSeconds, long decisionSeconds) {
    String key = eventKey == null ? "" : eventKey.toLowerCase(Locale.ROOT);
    for (String mark : DECISION_MARKS) if (key.contains(mark)) return decisionSeconds;
    return infoSeconds;
  }

  static long lifetime(String eventKey) {
    return lifetime(eventKey, INFO_SECONDS, DECISION_SECONDS);
  }

  /** @return how many messages were removed; stops at the first failure of the bot itself. */
  static int run(ModerationStore store, Remover remover, long nowEpochSeconds) throws Exception {
    return run(store, remover, nowEpochSeconds, INFO_SECONDS, DECISION_SECONDS);
  }

  static int run(
      ModerationStore store,
      Remover remover,
      long nowEpochSeconds,
      long infoSeconds,
      long decisionSeconds)
      throws Exception {
    int removed = 0;
    // The shortest lifetime bounds the search; each row is then checked against its own.
    long shortest = Math.min(infoSeconds, decisionSeconds);
    for (var message : store.sentMessages(nowEpochSeconds - shortest, 100)) {
      if (nowEpochSeconds - message.sentAt()
          < lifetime(message.eventKey(), infoSeconds, decisionSeconds)) continue;
      if (remover.remove(message.recipient(), message.messageId())) {
        store.forgetSentMessage(message.id());
        removed++;
      }
    }
    return removed;
  }
}
