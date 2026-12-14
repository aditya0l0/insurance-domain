package com.reallife.insurance.dto;

import java.time.Instant;

public record HealthResponse(
        String status,
        String database,
        String application,
        Instant timestamp
) {
}
