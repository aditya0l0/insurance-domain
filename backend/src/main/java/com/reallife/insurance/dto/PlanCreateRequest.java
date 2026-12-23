package com.reallife.insurance.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.reallife.insurance.entity.PlanStatus;
import com.reallife.insurance.entity.PlanType;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PlanCreateRequest(
        @NotBlank(message = "Plan code is required")
        @Size(min = 2, max = 12, message = "Plan code must be between 2 and 12 characters")
        @Pattern(regexp = "^[A-Za-z0-9]+$", message = "Plan code must contain only letters and numbers")
        String planCode,

        @NotBlank(message = "Plan name is required")
        @Size(min = 2, max = 60, message = "Plan name must be between 2 and 60 characters")
        String planName,

        @NotNull(message = "Plan type is required")
        PlanType planType,

        @NotNull(message = "Policy period is required")
        @Min(value = 1, message = "Policy period must be at least 1 year")
        @Max(value = 50, message = "Policy period must be at most 50 years")
        Integer policyPeriod,

        @NotNull(message = "Interest rate is required")
        @DecimalMin(value = "0.00", message = "Interest rate must be at least 0.00")
        @DecimalMax(value = "99.99", message = "Interest rate must be at most 99.99")
        @Digits(integer = 2, fraction = 2, message = "Interest rate must have at most 2 decimal places")
        BigDecimal interestRate,

        @NotNull(message = "Total amount is required")
        @DecimalMin(value = "0.01", message = "Total amount must be greater than 0.00")
        @Digits(integer = 10, fraction = 2, message = "Total amount must have up to 10 whole digits and at most 2 decimal places")
        BigDecimal totalAmt,

        @NotNull(message = "Return amount is required")
        @DecimalMin(value = "0.01", message = "Return amount must be greater than 0.00")
        @Digits(integer = 10, fraction = 2, message = "Return amount must have up to 10 whole digits and at most 2 decimal places")
        BigDecimal returnAmt,

        @NotNull(message = "Launch date is required")
        LocalDate createdDate,

        @NotBlank(message = "Plan details are required")
        @Size(min = 5, max = 250, message = "Plan details must be between 5 and 250 characters")
        String details,

        @NotBlank(message = "Branch code is required")
        @Size(min = 2, max = 10, message = "Branch code must be between 2 and 10 characters")
        @Pattern(regexp = "^[A-Za-z0-9]+$", message = "Branch code must contain only letters and numbers")
        String branchCode,

        PlanStatus status
) {
    public PlanCreateRequest {
        planCode = trimOrNull(planCode);
        planName = trimOrNull(planName);
        details = trimOrNull(details);
        branchCode = trimOrNull(branchCode);
        status = status != null ? status : PlanStatus.Active;
    }

    @JsonIgnore
    @AssertTrue(message = "Return amount must be greater than or equal to total amount")
    public boolean isReturnAmtValid() {
        if (totalAmt == null || returnAmt == null) {
            return true;
        }
        return returnAmt.compareTo(totalAmt) >= 0;
    }

    private static String trimOrNull(String value) {
        return value == null ? null : value.trim();
    }
}
