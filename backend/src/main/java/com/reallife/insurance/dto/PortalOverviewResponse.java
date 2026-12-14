package com.reallife.insurance.dto;

import java.time.Instant;

public record PortalOverviewResponse(
        String portal,
        String username,
        String role,
        String message,
        Instant timestamp
) {
}
