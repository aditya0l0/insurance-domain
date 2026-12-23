package com.reallife.insurance.dto;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record TdsResponse(
        String tdsId,
        @JsonFormat(shape = JsonFormat.Shape.STRING)
        BigDecimal tdsLimit,
        @JsonFormat(shape = JsonFormat.Shape.STRING)
        BigDecimal tdsPercent,
        LocalDate transDate,
        String description,
        Instant createdAt,
        Instant updatedAt
) {
}
