package com.reallife.insurance.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.reallife.insurance.entity.PlanStatus;
import com.reallife.insurance.entity.PlanType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record PlanResponse(
        String planCode,
        String planName,
        PlanType planType,
        Integer policyPeriod,
        @JsonFormat(shape = JsonFormat.Shape.STRING)
        BigDecimal interestRate,
        @JsonFormat(shape = JsonFormat.Shape.STRING)
        BigDecimal totalAmt,
        @JsonFormat(shape = JsonFormat.Shape.STRING)
        BigDecimal returnAmt,
        String createdBy,
        LocalDate createdDate,
        String details,
        PlanStatus status,
        String branchCode,
        String branchName,
        Instant createdAt,
        Instant updatedAt
) {
}
