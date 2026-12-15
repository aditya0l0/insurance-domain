package com.reallife.insurance.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record TdsResponse(
        String tdsId,
        BigDecimal tdsLimit,
        BigDecimal tdsPercent,
        LocalDate transDate,
        String description,
        Instant createdAt,
        Instant updatedAt
) {
}
