package com.reallife.insurance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record BranchCreateRequest(
        @NotBlank(message = "Branch code is required")
        @Size(min = 2, max = 10, message = "Branch code must be between 2 and 10 characters")
        @Pattern(regexp = "^[A-Za-z0-9]+$", message = "Branch code must contain only letters and numbers")
        String branchCode,

        @NotBlank(message = "Branch name is required")
        @Size(max = 60, message = "Branch name must be at most 60 characters")
        String branchName,

        @NotNull(message = "Opening date is required")
        LocalDate enterDate,

        @NotBlank(message = "Address is required")
        @Size(max = 150, message = "Address must be at most 150 characters")
        String address,

        @NotBlank(message = "City is required")
        @Size(max = 40, message = "City must be at most 40 characters")
        String city,

        @NotBlank(message = "Contact number is required")
        @Size(min = 7, max = 15, message = "Contact number must be between 7 and 15 characters")
        @Pattern(
                regexp = "^(?=(?:.*\\d){7,})[0-9+\\-()\\s]{7,15}$",
                message = "Contact number must contain at least 7 digits and only valid phone characters"
        )
        String contact
) {
    public BranchCreateRequest {
        branchCode = trimOrNull(branchCode);
        branchName = trimOrNull(branchName);
        address = trimOrNull(address);
        city = trimOrNull(city);
        contact = trimOrNull(contact);
    }

    private static String trimOrNull(String value) {
        return value == null ? null : value.trim();
    }
}
