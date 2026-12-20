package me.lovelace.loveWebAdmin.integration;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.file.Path;
import java.util.ArrayList;
import me.lovelace.loveWebAdmin.database.ModerationStore;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;

class DirectMessageCleanupTest {
  @TempDir Path dir;
  ModerationStore store;

  @BeforeEach
  void open() throws Exception {
    store = new ModerationStore(dir.resolve("moderation.db"));
  }

  @AfterEach
  void close() throws Exception {
    store.close();
  }

  private int delivered(String key, String message, long sentAt) throws Exception {
    store.enqueue(key, "user-1", "{\"content\":\"hi\"}");
    int id = ((Number) store.due().getFirst().get("id")).intValue();
    assertTrue(store.takeDelivery(id));
    store.delivered(id, true, 1, null);
    store.recordSentMessage(id, message, sentAt);
    return id;
  }

  @Test
  void noticesLiveADayAndDecisionsThreeDays() throws Exception {
    long now = 1_000_000_000L;
    delivered("notice:7", "m1", now - 25 * 3600);
    delivered("ban:7:user-1", "m2", now - 25 * 3600);
    var removed = new ArrayList<String>();
    int count = DirectMessageCleanup.run(store, (r, m) -> removed.add(m), now);
    assertEquals(1, count);
    assertEquals(java.util.List.of("m1"), removed);
    // Three days later the ban notice goes as well.
    removed.clear();
    DirectMessageCleanup.run(store, (r, m) -> removed.add(m), now + 48 * 3600);
    assertEquals(java.util.List.of("m2"), removed);
  }

  @Test
  void aMessageTheBotCouldNotRemoveIsKeptForTheNextRun() throws Exception {
    long now = 1_000_000_000L;
    delivered("notice:8", "m3", now - 30 * 3600);
    assertEquals(0, DirectMessageCleanup.run(store, (r, m) -> false, now));
    assertEquals(1, store.sentMessages(now, 10).size());
    assertEquals(1, DirectMessageCleanup.run(store, (r, m) -> true, now));
    assertTrue(store.sentMessages(now, 10).isEmpty());
  }

  @Test
  void freshMessagesAndMessagesWithoutAnIdAreNotTouched() throws Exception {
    long now = 1_000_000_000L;
    delivered("notice:9", "m4", now - 3600);
    delivered("notice:10", "", now - 90 * 3600);
    assertEquals(0, DirectMessageCleanup.run(store, (r, m) -> true, now));
  }

  @Test
  void lifetimesComeFromTheArguments() throws Exception {
    long now = 1_000_000_000L;
    delivered("notice:11", "m5", now - 2 * 3600);
    var removed = new ArrayList<String>();
    // A one-hour lifetime removes it; the default of a day would not.
    assertEquals(1, DirectMessageCleanup.run(store, (r, m) -> removed.add(m), now, 3600, 7200));
  }

  @Test
  void theReadButtonIsAddedOnceAndOnlyToMessages() {
    String withButton = LoveCoreDiscordBridge.withReadButton("{\"content\":\"hi\"}");
    assertTrue(withButton.contains("lwa:dm:read"));
    assertEquals(withButton, LoveCoreDiscordBridge.withReadButton(withButton));
    assertEquals("not json", LoveCoreDiscordBridge.withReadButton("not json"));
    assertEquals("{\"type\":\"X\"}", LoveCoreDiscordBridge.withReadButton("{\"type\":\"X\"}"));
  }
}
