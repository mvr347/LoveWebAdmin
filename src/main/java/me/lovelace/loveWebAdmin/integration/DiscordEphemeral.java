package me.lovelace.loveWebAdmin.integration;

import dev.lovelace.lovecore.api.discord.DiscordInteraction;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Removes short "only you can see this" notices after a few seconds. The interaction token is
 * enough for this request, so it needs neither the bot token nor a new LoveCore method.
 */
final class DiscordEphemeral {
  private static final HttpClient HTTP =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

  private DiscordEphemeral() {}

  /**
   * Seconds the message stays, or 0 to keep it. Anything with buttons or cards is a menu the person
   * is still using; a long text needs reading time; a link must stay clickable for a while.
   */
  static int lifetime(Map<?, ?> data) {
    if (data.get("components") instanceof List<?> rows && !rows.isEmpty()) return 0;
    if (data.get("embeds") instanceof List<?> embeds && !embeds.isEmpty()) return 0;
    String text = Objects.toString(data.get("content"), "");
    if (text.isBlank()) return 0;
    if (text.contains("<#") || text.contains("http")) return 30;
    if (text.length() <= 90) return 5;
    if (text.length() <= 200) return 8;
    return text.length() <= 400 ? 15 : 0;
  }

  static void expire(DiscordInteraction interaction, Map<?, ?> data) {
    int seconds = lifetime(data);
    if (seconds == 0
        || !interaction.applicationId().matches("[0-9]{15,22}")
        || !interaction.token().matches("[A-Za-z0-9._-]{20,}")) return;
    CompletableFuture.delayedExecutor(seconds, TimeUnit.SECONDS)
        .execute(
            () ->
                HTTP.sendAsync(
                    HttpRequest.newBuilder(
                            URI.create(
                                "https://discord.com/api/v10/webhooks/"
                                    + interaction.applicationId()
                                    + "/"
                                    + interaction.token()
                                    + "/messages/@original"))
                        .timeout(Duration.ofSeconds(10))
                        .DELETE()
                        .build(),
                    // Already dismissed by hand is fine: nothing to report either way.
                    HttpResponse.BodyHandlers.discarding()));
  }
}
