package com.reallife.insurance.dto;

import java.time.Instant;
import java.time.LocalDate;

public record BranchResponse(
        String branchCode,
        String branchName,
        LocalDate enterDate,
        String address,
        String city,
        String contact,
        Instant createdAt,
        Instant updatedAt
) {
}
