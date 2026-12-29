package me.lovelace.loveWebAdmin.database;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.file.*;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;

class PlayerSearchTest {
  @TempDir Path folder;

  @Test
  void oneNickWithTwoUuidsIsFoundOnce() throws Exception {
    var database = new DatabaseManager(folder);
    database.initialize();
    try {
      database.recordPlayerLogin(UUID.randomUUID().toString(), "Lovelace69", "10.0.0.1");
      database.recordPlayerLogin(UUID.randomUUID().toString(), "lovelace69", "10.0.0.2");
      database.recordPlayerLogin(UUID.randomUUID().toString(), "Lovelace70", "10.0.0.3");
      assertEquals(2, database.searchPlayers("lovelace", 6).size());
      assertEquals(1, database.searchPlayers("Lovelace69", 6).size());
      assertEquals(1, database.searchPlayers("lovelace", 1).size());
    } finally {
      database.close();
    }
  }
}
