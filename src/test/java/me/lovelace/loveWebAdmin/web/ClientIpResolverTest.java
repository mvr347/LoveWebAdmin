package me.lovelace.loveWebAdmin.web;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ClientIpResolverTest {

    @Test
    void blocksSpoofedHeadersFromUntrustedDirectClient() {
        String ip = ClientIpResolver.resolve(
                "198.51.100.25",
                "1.2.3.4",
                "5.6.7.8, 198.51.100.25",
                true,
                List.of("127.0.0.1", "::1")
        );
        assertEquals("198.51.100.25", ip);
    }

    @Test
    void trustsCfConnectingIpFromCloudflareIpv4AndIpv6Ranges() {
        String v4 = ClientIpResolver.resolve(
                "173.245.48.10",
                "203.0.113.42",
                "10.0.0.1, 203.0.113.42",
                true,
                List.of("127.0.0.1")
        );
        assertEquals("203.0.113.42", v4);

        String v6 = ClientIpResolver.resolve(
                "2400:cb00:1234::1",
                "2001:db8:85a3::8a2e:370:7334",
                null,
                true,
                List.of()
        );
        assertEquals("2001:db8:85a3:0:0:8a2e:370:7334", v6);
    }

    @Test
    void ignoresCloudflareRangeWhenCloudflareProxyDisabled() {
        String ip = ClientIpResolver.resolve(
                "173.245.48.10",
                "203.0.113.42",
                "203.0.113.42",
                false,
                List.of("127.0.0.1", "::1")
        );
        assertEquals("173.245.48.10", ip);
    }

    @Test
    void walksXForwardedForRightToLeftSkippingTrustedProxies() {
        String ip = ClientIpResolver.resolve(
                "127.0.0.1",
                null,
                "9.9.9.9, 198.51.100.77, 104.16.10.5",
                true,
                List.of("127.0.0.1", "::1")
        );
        assertEquals("198.51.100.77", ip);
    }

    @Test
    void trustsCfConnectingIpBehindLocalReverseProxyChain() {
        String ip = ClientIpResolver.resolve(
                "::1",
                "203.0.113.99",
                "203.0.113.99, 172.64.0.5",
                true,
                List.of("127.0.0.1", "::1")
        );
        assertEquals("203.0.113.99", ip);
    }

    @Test
    void normalizesIpv4MappedIpv6Addresses() {
        assertEquals("203.0.113.10", ClientIpResolver.normalizeIp("::ffff:203.0.113.10"));
        assertEquals("127.0.0.1", ClientIpResolver.normalizeIp("127.0.0.1"));
        assertEquals("2001:db8:0:0:0:0:0:1", ClientIpResolver.normalizeIp("2001:0DB8:0000:0000:0000:0000:0000:0001"));
    }

    @Test
    void validatesIpLiteralsAndCidrsWithoutDns() {
        assertTrue(ClientIpResolver.isValidIpLiteral("203.0.113.5"));
        assertTrue(ClientIpResolver.isValidIpLiteral("2001:db8::1"));
        assertFalse(ClientIpResolver.isValidIpLiteral("example.com"));
        assertFalse(ClientIpResolver.isValidIpLiteral("203.0.113.0/24"));

        assertTrue(ClientIpResolver.isValidIpOrCidr("10.0.0.0/8"));
        assertTrue(ClientIpResolver.isValidIpOrCidr("2400:cb00::/32"));
        assertFalse(ClientIpResolver.isValidIpOrCidr("10.0.0.0/33"));
        assertFalse(ClientIpResolver.isValidIpOrCidr("not-an-ip"));
    }
}
