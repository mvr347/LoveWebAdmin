package me.lovelace.loveWebAdmin.managers;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Turns the counters of the Open Bukkit Layer (org.openbukkit.PluginTimings, only grows) into what
 * each plugin took since the previous sample. On another core there is nothing to read.
 */
public final class PluginTickSampler {
    /** Sampling period of the caller, in server ticks: the unit behind "ms per tick". */
    public static final int PERIOD_TICKS = 1200;
    /** A plugin that took less than 0.1 ms in a whole period is not worth a row. */
    private static final long MIN_NANOS = 100_000L;

    /** One plugin's share of one period; maxMs and worst are the worst single call since startup. */
    public record PluginTick(String plugin, double ms, long calls, double maxMs, String worst) {}

    private final Supplier<List<?>> source;
    private final Map<String, long[]> previous = new HashMap<>();
    private boolean started;

    public PluginTickSampler(Supplier<List<?>> source) {
        this.source = source;
    }

    /** The layer's counters, or null where the server has none. */
    public static PluginTickSampler fromLayer(ClassLoader loader) {
        try {
            Method totals = Class.forName("org.openbukkit.PluginTimings", false, loader).getMethod("totals");
            return new PluginTickSampler(() -> {
                try {
                    return (List<?>) totals.invoke(null);
                } catch (ReflectiveOperationException e) {
                    throw new IllegalStateException("PluginTimings.totals() failed", e);
                }
            });
        } catch (ClassNotFoundException | NoSuchMethodException | RuntimeException | LinkageError e) {
            // Any refusal means "no layer": a class loader may answer an unknown name with more than
            // ClassNotFoundException (MockBukkit's throws NullPointerException), and the panel must start.
            return null;
        }
    }

    /** What each plugin took since the last call; the first call only remembers the counters. */
    public synchronized List<PluginTick> sample() {
        var ticks = new ArrayList<PluginTick>();
        for (Object item : source.get()) {
            var row = (Map<?, ?>) item;
            String plugin = String.valueOf(row.get("plugin"));
            long nanos = number(row, "taskNanos") + number(row, "eventNanos");
            long calls = number(row, "taskCalls") + number(row, "eventCalls");
            long[] last = previous.put(plugin, new long[] {nanos, calls});
            if (!started) continue;
            // A plugin seen for the first time, or counters that started over, count from zero.
            boolean reset = last == null || nanos < last[0];
            long spent = reset ? nanos : nanos - last[0];
            if (spent < MIN_NANOS) continue;
            ticks.add(new PluginTick(
                    plugin,
                    spent / 1e6,
                    reset ? calls : calls - last[1],
                    number(row, "maxNanos") / 1e6,
                    String.valueOf(row.get("worst"))));
        }
        started = true;
        return ticks;
    }

    private static long number(Map<?, ?> row, String key) {
        return row.get(key) instanceof Number n ? n.longValue() : 0L;
    }
}
