package com.reallife.insurance.dto;

import java.time.Instant;

public record WingResponse(
        Long wingId,
        String wing,
        String branchCode,
        String branchName,
        Instant createdAt,
        Instant updatedAt
) {
}
