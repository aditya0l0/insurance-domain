package com.reallife.insurance.dto;

import com.reallife.insurance.entity.PlanStatus;
import jakarta.validation.constraints.NotNull;

public record PlanStatusUpdateRequest(
        @NotNull(message = "Status is required")
        PlanStatus status
) {
}
