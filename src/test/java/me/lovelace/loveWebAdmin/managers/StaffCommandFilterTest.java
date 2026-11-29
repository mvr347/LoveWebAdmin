package me.lovelace.loveWebAdmin.managers;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import me.lovelace.loveWebAdmin.LoveWebAdmin;
import org.bukkit.configuration.file.YamlConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class StaffCommandFilterTest {
  LoveWebAdmin plugin;

  @BeforeEach
  void setup() {
    MockBukkit.mock();
    MockBukkit.createMockPlugin("LoveCore");
    MockBukkit.createMockPlugin("LoveEssential");
    var config = new YamlConfiguration();
    config.set("web.enabled", false);
    config.set("web.host", "127.0.0.1");
    plugin = MockBukkit.loadWithConfig(LoveWebAdmin.class, config);
  }

  @AfterEach
  void stop() {
    MockBukkit.unmock();
  }

  @Test
  void ignoresRoutineCommandsIncludingNamespacedAndLeSubcommands() {
    var audit = plugin.getStaffAuditManager();
    assertTrue(audit.isIgnoredStaffCommand("/home"));
    assertTrue(audit.isIgnoredStaffCommand("/sethome base"));
    assertTrue(audit.isIgnoredStaffCommand("/spawn"));
    assertTrue(audit.isIgnoredStaffCommand("/essentials:home base"));
    assertTrue(audit.isIgnoredStaffCommand("/le spawn"));
    assertTrue(audit.isIgnoredStaffCommand("/le home"));
    assertTrue(audit.isIgnoredStaffCommand("/le:tpa Alex"));
    assertTrue(audit.isIgnoredStaffCommand("/rep check Alex"));
    assertTrue(audit.isIgnoredStaffCommand("/contracts"));
    assertTrue(audit.isIgnoredStaffCommand("/loveclaimsadmin gem give Lovelace69 archon_ceres_vita"));
    assertTrue(audit.isIgnoredStaffCommand("/loveclaims info"));
    assertTrue(audit.isIgnoredStaffCommand("/lovecontractsadmin reload"));
    assertTrue(audit.isIgnoredStaffCommand("/lovebehavioradmin check"));
  }

  @Test
  void neverIgnoresModerationCriticalOrSuspiciousCommands() {
    var audit = plugin.getStaffAuditManager();
    assertFalse(audit.isIgnoredStaffCommand("/ban Alex griefing"));
    assertFalse(audit.isIgnoredStaffCommand("/mute Alex spam"));
    assertFalse(audit.isIgnoredStaffCommand("/kick Alex"));
    assertFalse(audit.isIgnoredStaffCommand("/le vanish"));
    assertFalse(audit.isIgnoredStaffCommand("/op Alex"));
    assertFalse(audit.isIgnoredStaffCommand("/gamemode creative"));
    assertFalse(audit.isIgnoredStaffCommand("/give Alex diamond 64"));
    assertFalse(audit.isIgnoredStaffCommand("/lp user Alex permission set *"));
  }
}
