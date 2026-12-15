package com.reallife.insurance.dto;

import java.time.Instant;

public record CompanyInfoResponse(
        Byte companyId,
        String companyName,
        String shortName,
        String tagline,
        String headOfficeAddress,
        String city,
        String state,
        String pincode,
        String contactPhone,
        String contactEmail,
        String websiteUrl,
        String cinNumber,
        String panNumber,
        String footerText,
        Instant updatedAt
) {
}
