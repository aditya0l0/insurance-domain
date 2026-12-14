package com.reallife.insurance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RecoverPasswordRequest(
        @NotBlank(message = "Username is required")
        @Size(max = 30, message = "Username must be at most 30 characters")
        String username,

        @NotBlank(message = "Security question is required")
        @Size(max = 4, message = "Security question ID must be at most 4 characters")
        String questId,

        @NotBlank(message = "Security answer is required")
        @Size(max = 200, message = "Security answer must be at most 200 characters")
        String securityAnswer,

        @NotBlank(message = "New password is required")
        @Size(min = 8, max = 72, message = "New password must be between 8 and 72 characters")
        String newPassword
) {
}
