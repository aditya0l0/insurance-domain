package com.reallife.insurance.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public record CompanyInfoUpdateRequest(
        @NotBlank(message = "Company name is required")
        @Size(max = 100, message = "Company name must be at most 100 characters")
        String companyName,

        @NotBlank(message = "Short name is required")
        @Size(max = 10, message = "Short name must be at most 10 characters")
        String shortName,

        @NotBlank(message = "Tagline is required")
        @Size(max = 150, message = "Tagline must be at most 150 characters")
        String tagline,

        @NotBlank(message = "Head office address is required")
        @Size(max = 200, message = "Head office address must be at most 200 characters")
        String headOfficeAddress,

        @NotBlank(message = "City is required")
        @Size(max = 50, message = "City must be at most 50 characters")
        String city,

        @NotBlank(message = "State is required")
        @Size(max = 50, message = "State must be at most 50 characters")
        String state,

        @NotBlank(message = "Pincode is required")
        @Pattern(regexp = "^\\d{6}$", message = "Pincode must be exactly 6 digits")
        String pincode,

        @NotBlank(message = "Contact phone is required")
        @Size(min = 7, max = 20, message = "Contact phone must be between 7 and 20 characters")
        @Pattern(
                regexp = "^(?=(?:.*\\d){7,})[0-9+\\-()\\s]{7,20}$",
                message = "Contact phone must contain at least 7 digits and only valid phone characters"
        )
        String contactPhone,

        @NotBlank(message = "Contact email is required")
        @Email(message = "Contact email must be a valid email address")
        @Pattern(
                regexp = "^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",
                message = "Contact email must include a valid domain"
        )
        @Size(max = 80, message = "Contact email must be at most 80 characters")
        String contactEmail,

        @Size(max = 120, message = "Website URL must be at most 120 characters")
        @Pattern(
                regexp = "^https?://[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+(?::\\d{1,5})?(?:[/?#][^\\s]*)?$",
                message = "Website URL must be a valid http:// or https:// URL"
        )
        String websiteUrl,

        @Size(max = 30, message = "CIN number must be at most 30 characters")
        @Pattern(
                regexp = "^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$",
                message = "CIN number must follow valid 21-character Indian CIN format"
        )
        String cinNumber,

        @Size(max = 15, message = "PAN number must be at most 15 characters")
        @Pattern(
                regexp = "^[A-Z]{5}[0-9]{4}[A-Z]$",
                message = "PAN number must follow valid 10-character Indian PAN format"
        )
        String panNumber,

        @NotBlank(message = "Footer text is required")
        @Size(max = 150, message = "Footer text must be at most 150 characters")
        String footerText
) {
    public CompanyInfoUpdateRequest {
        companyName = trimOrNull(companyName);
        shortName = trimOrNull(shortName);
        tagline = trimOrNull(tagline);
        headOfficeAddress = trimOrNull(headOfficeAddress);
        city = trimOrNull(city);
        state = trimOrNull(state);
        pincode = trimOrNull(pincode);
        contactPhone = trimOrNull(contactPhone);
        contactEmail = trimOrNull(contactEmail);
        websiteUrl = trimToNullIfBlank(websiteUrl);
        cinNumber = trimUpperToNullIfBlank(cinNumber);
        panNumber = trimUpperToNullIfBlank(panNumber);
        footerText = trimOrNull(footerText);
    }

    private static String trimOrNull(String value) {
        return value == null ? null : value.trim();
    }

    private static String trimToNullIfBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String trimUpperToNullIfBlank(String value) {
        String trimmed = trimToNullIfBlank(value);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }
}
