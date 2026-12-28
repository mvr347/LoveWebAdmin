package me.lovelace.loveWebAdmin.managers;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CoreConfigRedactorTest {
    @Test
    void hidesSecretsAndKeepsTheRest() {
        String out = CoreConfigRedactor.redact(String.join("\n",
            "# rcon.password = \"old-pass\"",
            "view-distance = 10",
            "level-seed = 12345",
            "forwarding = { mode = \"velocity\", secret = \"abc#def\", port = 3 }",
            "[rcon]",
            "password = 'hunter2' # note",
            "tokens = [",
            "  \"t-one\",",
            "]",
            "motd = \"hi\""));
        for (String leaked : new String[] {"old-pass", "12345", "abc#def", "hunter2", "t-one"}) assertFalse(out.contains(leaked), leaked);
        for (String kept : new String[] {"view-distance = 10", "mode = \"velocity\"", "port = 3", "# note", "motd = \"hi\""}) assertTrue(out.contains(kept), kept);
    }

    @Test
    void hidesEverythingInsideASecretTable() {
        String out = CoreConfigRedactor.redact("[velocity.secret]\nvalue = \"abc\"\n[world]\nname = \"world\"");
        assertFalse(out.contains("abc"));
        assertTrue(out.contains("name = \"world\""));
    }

    @Test
    void leavesAPlainConfigUntouched() {
        String text = "a = 1\n\n[b]\nc = [\"x\", \"y\"]\n";
        assertEquals(text, CoreConfigRedactor.redact(text));
    }
}
