package com.reallife.insurance.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenServiceTest {

    private static final String TEST_SECRET =
            "unit-test-real-life-insurance-portal-jwt-signing-secret-key-256bit";

    private JwtProperties createProperties(long expirationMs) {
        JwtProperties properties = new JwtProperties();
        properties.setSecret(TEST_SECRET);
        properties.setExpirationMs(expirationMs);
        return properties;
    }

    @Test
    void generatesAndValidatesTokenWithExpectedClaims() {
        Instant issuedAt = Instant.parse("2026-12-14T12:00:00Z");
        Clock fixedClock = Clock.fixed(issuedAt, ZoneOffset.UTC);
        JwtTokenService service = new JwtTokenService(createProperties(3_600_000L), fixedClock);

        AuthenticatedUser user = new AuthenticatedUser(
                42L,
                "agent001",
                "hashed-pw",
                true,
                List.of("ROLE_AGENT"));

        JwtTokenService.GeneratedToken generated = service.generateToken(user);
        assertThat(generated.token()).isNotBlank();
        assertThat(generated.expiresAt()).isEqualTo(issuedAt.plusMillis(3_600_000L));

        JwtTokenService.JwtPrincipal principal = service.parseAndValidate(generated.token());
        assertThat(principal.userId()).isEqualTo(42L);
        assertThat(principal.username()).isEqualTo("agent001");
        assertThat(principal.roles()).containsExactly("ROLE_AGENT");
        assertThat(principal.issuedAt()).isEqualTo(issuedAt);
        assertThat(principal.expiresAt()).isEqualTo(issuedAt.plusMillis(3_600_000L));
    }

    @Test
    void rejectsTamperedTokenSignature() {
        JwtTokenService service = new JwtTokenService(createProperties(3_600_000L));
        String token = service.generateToken(1L, "admin", List.of("ROLE_ADMIN")).token();

        String[] parts = token.split("\\.");
        String tamperedSig = parts[2].substring(0, parts[2].length() - 2) + "XX";
        String tamperedToken = parts[0] + "." + parts[1] + "." + tamperedSig;

        assertThatThrownBy(() -> service.parseAndValidate(tamperedToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsMalformedToken() {
        JwtTokenService service = new JwtTokenService(createProperties(3_600_000L));

        assertThatThrownBy(() -> service.parseAndValidate("not-a-jwt-token"))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsExpiredToken() {
        Instant issuedAt = Instant.parse("2026-12-14T12:00:00Z");
        JwtTokenService issuer = new JwtTokenService(
                createProperties(60_000L),
                Clock.fixed(issuedAt, ZoneOffset.UTC));

        String token = issuer.generateToken(3L, "user001", List.of("ROLE_USER")).token();

        JwtTokenService validatorAfterExpiry = new JwtTokenService(
                createProperties(60_000L),
                Clock.fixed(issuedAt.plusSeconds(120), ZoneOffset.UTC));

        assertThatThrownBy(() -> validatorAfterExpiry.parseAndValidate(token))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void rejectsSecretShorterThan256Bits() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret("too-short-secret");
        properties.setExpirationMs(3_600_000L);

        assertThatThrownBy(() -> new JwtTokenService(properties))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("256 bits");
    }
}
