package me.lovelace.loveWebAdmin.web;

import jakarta.servlet.http.HttpServletRequest;
import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import me.lovelace.loveWebAdmin.LoveWebAdmin;

/**
 * Resolves the real client IP address behind Cloudflare or a local reverse proxy,
 * while strictly ignoring spoofed proxy headers from untrusted direct peers.
 */
public final class ClientIpResolver {

  private static final Pattern IPV4_LITERAL =
      Pattern.compile(
          "^(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(?:\\.(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}$");

  private static final List<Cidr> CLOUDFLARE_CIDRS =
      parseCidrs(
          List.of(
              "173.245.48.0/20",
              "103.21.244.0/22",
              "103.22.200.0/22",
              "103.31.4.0/22",
              "141.101.64.0/18",
              "108.162.192.0/18",
              "190.93.240.0/20",
              "188.114.96.0/20",
              "197.234.240.0/22",
              "198.41.128.0/17",
              "162.158.0.0/15",
              "104.16.0.0/13",
              "104.24.0.0/14",
              "172.64.0.0/13",
              "131.0.72.0/22",
              "2400:cb00::/32",
              "2606:4700::/32",
              "2803:f800::/32",
              "2405:b500::/32",
              "2405:8100::/32",
              "2a06:98c0::/29",
              "2c0f:f248::/32"));

  private static final List<String> DEFAULT_LOCAL_PROXIES = List.of("127.0.0.1", "::1");

  private ClientIpResolver() {}

  public static String resolve(LoveWebAdmin plugin, HttpServletRequest req) {
    if (req == null) return "";
    String remoteAddr = req.getRemoteAddr();
    String cfIp = req.getHeader("CF-Connecting-IP");
    String xff = req.getHeader("X-Forwarded-For");
    boolean cloudflareProxy =
        plugin == null || plugin.getConfig().getBoolean("security.cloudflare-proxy", true);
    List<String> trusted =
        plugin != null && plugin.getConfig().isSet("security.trusted-proxies")
            ? plugin.getConfig().getStringList("security.trusted-proxies")
            : DEFAULT_LOCAL_PROXIES;
    return resolve(remoteAddr, cfIp, xff, cloudflareProxy, trusted);
  }

  public static String resolve(
      String remoteAddr,
      String cfConnectingIp,
      String xForwardedFor,
      boolean cloudflareProxy,
      List<String> trustedProxies) {
    String normalizedRemote = normalizeIp(remoteAddr);
    if (normalizedRemote == null) return remoteAddr == null ? "" : remoteAddr.trim();

    List<Cidr> customCidrs = parseCidrs(trustedProxies);
    if (!isTrustedProxy(normalizedRemote, cloudflareProxy, customCidrs)) {
      return normalizedRemote;
    }

    String cf = normalizeIp(cfConnectingIp);
    if (cf != null) {
      return cf;
    }

    if (xForwardedFor != null && !xForwardedFor.isBlank()) {
      String[] parts = xForwardedFor.split(",");
      String firstValid = null;
      for (int i = parts.length - 1; i >= 0; i--) {
        String candidate = normalizeIp(parts[i]);
        if (candidate == null) continue;
        firstValid = candidate;
        if (!isTrustedProxy(candidate, cloudflareProxy, customCidrs)) {
          return candidate;
        }
      }
      if (firstValid != null) return firstValid;
    }

    return normalizedRemote;
  }

  public static boolean isValidIpLiteral(String raw) {
    return normalizeIp(raw) != null;
  }

  public static boolean isValidIpOrCidr(String raw) {
    if (raw == null) return false;
    String s = raw.trim();
    if (s.isEmpty()) return false;
    int slash = s.indexOf('/');
    if (slash < 0) return isValidIpLiteral(s);
    String ipPart = s.substring(0, slash).trim();
    String prefixPart = s.substring(slash + 1).trim();
    InetAddress addr = parseLiteralAddress(ipPart);
    if (addr == null) return false;
    try {
      int prefix = Integer.parseInt(prefixPart);
      int maxBits = addr instanceof Inet4Address ? 32 : 128;
      return prefix >= 0 && prefix <= maxBits;
    } catch (NumberFormatException ignored) {
      return false;
    }
  }

  /**
   * Normalizes an IPv4 or IPv6 literal without performing DNS lookups.
   * Returns null when the input is not a valid IP literal.
   */
  public static String normalizeIp(String raw) {
    InetAddress addr = parseLiteralAddress(raw);
    if (addr == null) return null;
    if (addr instanceof Inet6Address inet6) {
      byte[] bytes = inet6.getAddress();
      if (isIpv4Mapped(bytes)) {
        byte[] v4 = new byte[4];
        System.arraycopy(bytes, 12, v4, 0, 4);
        try {
          return InetAddress.getByAddress(v4).getHostAddress();
        } catch (UnknownHostException ignored) {
        }
      }
      String host = inet6.getHostAddress();
      int zone = host.indexOf('%');
      if (zone >= 0) host = host.substring(0, zone);
      return host.toLowerCase(Locale.ROOT);
    }
    return addr.getHostAddress();
  }

  private static boolean isTrustedProxy(
      String normalizedIp, boolean cloudflareProxy, List<Cidr> customCidrs) {
    InetAddress addr = parseLiteralAddress(normalizedIp);
    if (addr == null) return false;
    for (Cidr cidr : customCidrs) {
      if (cidr.contains(addr)) return true;
    }
    if (cloudflareProxy) {
      for (Cidr cidr : CLOUDFLARE_CIDRS) {
        if (cidr.contains(addr)) return true;
      }
    }
    return false;
  }

  private static InetAddress parseLiteralAddress(String raw) {
    if (raw == null) return null;
    String s = raw.trim();
    if (s.isEmpty() || s.length() > 64) return null;
    if (s.startsWith("[")) {
      int close = s.indexOf(']');
      if (close <= 1) return null;
      s = s.substring(1, close);
    } else {
      int firstColon = s.indexOf(':');
      int lastColon = s.lastIndexOf(':');
      if (firstColon > 0 && firstColon == lastColon && s.contains(".")) {
        // IPv4 with port, e.g. 203.0.113.10:54321
        s = s.substring(0, firstColon);
      }
    }
    int zone = s.indexOf('%');
    if (zone >= 0) {
      s = s.substring(0, zone);
    }
    if (!IPV4_LITERAL.matcher(s).matches() && !looksLikeIpv6Literal(s)) {
      return null;
    }
    try {
      return InetAddress.getByName(s);
    } catch (UnknownHostException e) {
      return null;
    }
  }

  private static boolean looksLikeIpv6Literal(String s) {
    if (!s.contains(":")) return false;
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      boolean ok =
          (c >= '0' && c <= '9')
              || (c >= 'a' && c <= 'f')
              || (c >= 'A' && c <= 'F')
              || c == ':'
              || c == '.';
      if (!ok) return false;
    }
    return true;
  }

  private static boolean isIpv4Mapped(byte[] bytes) {
    if (bytes.length != 16) return false;
    for (int i = 0; i < 10; i++) {
      if (bytes[i] != 0) return false;
    }
    return bytes[10] == (byte) 0xff && bytes[11] == (byte) 0xff;
  }

  private static List<Cidr> parseCidrs(List<String> specs) {
    if (specs == null || specs.isEmpty()) return List.of();
    List<Cidr> result = new ArrayList<>();
    for (String raw : specs) {
      Cidr cidr = Cidr.parse(raw);
      if (cidr != null) result.add(cidr);
    }
    return result;
  }

  private record Cidr(byte[] network, int prefixBits) {
    static Cidr parse(String raw) {
      if (raw == null) return null;
      String s = raw.trim();
      if (s.isEmpty()) return null;
      int slash = s.indexOf('/');
      String ipPart = slash < 0 ? s : s.substring(0, slash).trim();
      InetAddress addr = parseLiteralAddress(ipPart);
      if (addr == null) return null;
      byte[] bytes = normalizeBytes(addr);
      int maxBits = bytes.length * 8;
      int prefix = maxBits;
      if (slash >= 0) {
        try {
          prefix = Integer.parseInt(s.substring(slash + 1).trim());
        } catch (NumberFormatException ignored) {
          return null;
        }
        if (prefix < 0 || prefix > maxBits) return null;
      }
      return new Cidr(bytes, prefix);
    }

    boolean contains(InetAddress addr) {
      byte[] target = normalizeBytes(addr);
      if (target.length != network.length) return false;
      int fullBytes = prefixBits / 8;
      int remBits = prefixBits % 8;
      for (int i = 0; i < fullBytes; i++) {
        if (target[i] != network[i]) return false;
      }
      if (remBits > 0) {
        int mask = (0xff << (8 - remBits)) & 0xff;
        return (target[fullBytes] & mask) == (network[fullBytes] & mask);
      }
      return true;
    }

    private static byte[] normalizeBytes(InetAddress addr) {
      byte[] bytes = addr.getAddress();
      if (bytes.length == 16 && isIpv4Mapped(bytes)) {
        byte[] v4 = new byte[4];
        System.arraycopy(bytes, 12, v4, 0, 4);
        return v4;
      }
      return bytes;
    }
  }
}
