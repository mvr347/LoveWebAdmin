package me.lovelace.loveWebAdmin.managers;

import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Hides secret values of a TOML config before it is shown in the panel. Line based on purpose:
 * comments survive, and a commented-out secret is hidden as well. */
public final class CoreConfigRedactor {
    public static final String HIDDEN = "\"***\"";
    private static final List<String> SECRET_WORDS = List.of("password", "secret", "token", "key", "seed", "resource-pack");
    private static final Pattern PAIR = Pattern.compile(
        "([\"']?[A-Za-z0-9_.-]+[\"']?)(\\s*=\\s*)(\"\"\"|'''|\"(?:\\\\.|[^\"\\\\])*\"|'[^']*'|\\[[^\\]]*\\]?|\\{|[^,}#\\s]+)");

    private CoreConfigRedactor() {}

    static boolean isSecret(String key) {
        String name = key.replace("\"", "").replace("'", "").toLowerCase(Locale.ROOT);
        name = name.substring(name.lastIndexOf('.') + 1);
        for (String word : SECRET_WORDS) if (name.contains(word)) return true;
        return false;
    }

    public static String redact(String text) {
        StringBuilder out = new StringBuilder(text.length());
        String closing = null;      // end marker of a multi-line secret value being dropped
        boolean secretTable = false;
        for (String line : text.split("\n", -1)) {
            if (closing != null) {
                if (line.contains(closing)) closing = null;
                continue;
            }
            String trimmed = line.strip();
            if (trimmed.startsWith("[")) {
                secretTable = isSecret(trimmed.replaceAll("[\\[\\]]|#.*", "").strip());
            }
            Matcher pair = PAIR.matcher(line);
            StringBuilder next = new StringBuilder();
            int copied = 0;
            int from = 0;
            while (from <= line.length() && pair.find(from)) {
                String value = pair.group(3);
                if (!secretTable && !isSecret(pair.group(1))) {
                    // Step inside an inline table or array, so secret keys within it are found too.
                    from = value.startsWith("{") || value.startsWith("[") ? pair.start(3) + 1 : pair.end();
                    continue;
                }
                next.append(line, copied, pair.start(3)).append(HIDDEN);
                String marker = null;
                if (value.equals("\"\"\"") || value.equals("'''")) marker = value;
                else if (value.equals("{")) marker = "}";
                else if (value.startsWith("[") && !value.endsWith("]")) marker = "]";
                if (marker == null) {
                    copied = from = pair.end();
                    continue;
                }
                int end = line.indexOf(marker, pair.end());
                if (end < 0) {
                    closing = marker;
                    copied = from = line.length();
                    break;
                }
                copied = from = end + marker.length();
            }
            next.append(line.substring(copied));
            out.append(next).append('\n');
        }
        out.setLength(Math.max(0, out.length() - 1));
        return out.toString();
    }
}
