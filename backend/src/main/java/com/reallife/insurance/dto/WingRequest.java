package com.reallife.insurance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record WingRequest(
        @NotBlank(message = "Branch code is required")
        @Size(min = 2, max = 10, message = "Branch code must be between 2 and 10 characters")
        @Pattern(regexp = "^[A-Za-z0-9]+$", message = "Branch code must contain only letters and numbers")
        String branchCode,

        @NotBlank(message = "Wing code is required")
        @Size(min = 1, max = 4, message = "Wing code must be between 1 and 4 characters")
        @Pattern(regexp = "^[A-Za-z0-9]+$", message = "Wing code must contain only letters and numbers")
        String wing
) {
    public WingRequest {
        branchCode = branchCode == null ? null : branchCode.trim();
        wing = wing == null ? null : wing.trim();
    }
}
