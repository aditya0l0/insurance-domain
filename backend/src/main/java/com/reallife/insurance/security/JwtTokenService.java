package com.reallife.insurance.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.Date;
import java.util.List;

@Service
public class JwtTokenService {

    public static final String CLAIM_USER_ID = "uid";
    public static final String CLAIM_ROLES = "roles";
    private static final int MIN_SECRET_BYTES = 32;

    private final SecretKey signingKey;
    private final long expirationMs;
    private final Clock clock;

    @Autowired
    public JwtTokenService(JwtProperties properties) {
        this(properties, Clock.systemUTC());
    }

    public JwtTokenService(JwtProperties properties, Clock clock) {
        if (properties == null || properties.getSecret() == null || properties.getSecret().isBlank()) {
            throw new IllegalStateException("JWT secret must be configured and non-blank");
        }
        byte[] keyBytes = properties.getSecret().getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("JWT secret must be at least 256 bits (32 bytes) for HS256");
        }
        if (properties.getExpirationMs() <= 0) {
            throw new IllegalStateException("JWT expirationMs must be positive");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = properties.getExpirationMs();
        this.clock = clock;
    }

    public GeneratedToken generateToken(AuthenticatedUser user) {
        return generateToken(user.getUserId(), user.getUsername(), user.getRoles());
    }

    public GeneratedToken generateToken(Long userId, String username, List<String> roles) {
        Instant now = Instant.now(clock);
        Instant expiresAt = now.plusMillis(expirationMs);

        String token = Jwts.builder()
                .subject(username)
                .claim(CLAIM_USER_ID, userId)
                .claim(CLAIM_ROLES, roles)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();

        return new GeneratedToken(token, expiresAt);
    }

    public JwtPrincipal parseAndValidate(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .clock(() -> Date.from(Instant.now(clock)))
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String username = claims.getSubject();
        Number uidNumber = claims.get(CLAIM_USER_ID, Number.class);
        if (username == null || username.isBlank() || uidNumber == null) {
            throw new JwtException("JWT token is missing required subject or uid claims");
        }

        Object rawRoles = claims.get(CLAIM_ROLES);
        List<String> roles;
        if (rawRoles instanceof Collection<?> collection) {
            roles = collection.stream().map(Object::toString).toList();
        } else {
            roles = List.of();
        }

        Instant issuedAt = claims.getIssuedAt() != null ? claims.getIssuedAt().toInstant() : null;
        Instant expiresAt = claims.getExpiration() != null ? claims.getExpiration().toInstant() : null;
        return new JwtPrincipal(uidNumber.longValue(), username, roles, issuedAt, expiresAt);
    }

    public record GeneratedToken(String token, Instant expiresAt) {
    }

    public record JwtPrincipal(
            Long userId,
            String username,
            List<String> roles,
            Instant issuedAt,
            Instant expiresAt) {
    }
}
