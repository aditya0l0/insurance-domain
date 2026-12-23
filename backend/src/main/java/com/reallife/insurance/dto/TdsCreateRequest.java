package com.reallife.insurance.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TdsCreateRequest(
        @NotBlank(message = "TDS ID is required")
        @Size(min = 2, max = 15, message = "TDS ID must be between 2 and 15 characters")
        @Pattern(regexp = "^[A-Za-z0-9]+$", message = "TDS ID must contain only letters and numbers")
        String tdsId,

        @NotNull(message = "TDS limit is required")
        @DecimalMin(value = "0.00", message = "TDS limit cannot be negative")
        @Digits(integer = 8, fraction = 2, message = "TDS limit must have up to 8 whole digits and at most 2 decimal places")
        BigDecimal tdsLimit,

        @NotNull(message = "TDS percent is required")
        @DecimalMin(value = "0.00", message = "TDS percent must be at least 0.00")
        @DecimalMax(value = "99.99", message = "TDS percent must be at most 99.99")
        @Digits(integer = 2, fraction = 2, message = "TDS percent must have at most 2 decimal places")
        BigDecimal tdsPercent,

        @NotNull(message = "Effective date is required")
        LocalDate transDate,

        @NotBlank(message = "Description is required")
        @Size(max = 100, message = "Description must be at most 100 characters")
        String description
) {
    public TdsCreateRequest {
        tdsId = tdsId == null ? null : tdsId.trim();
        description = description == null ? null : description.trim();
    }
}
