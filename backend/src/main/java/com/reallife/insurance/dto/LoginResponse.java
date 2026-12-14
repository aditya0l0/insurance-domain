package com.reallife.insurance.dto;

import java.time.Instant;

public record LoginResponse(
        String token,
        String tokenType,
        Instant expiresAt,
        UserSummaryResponse user
) {
}
