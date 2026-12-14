package com.reallife.insurance.dto;

import java.util.List;

public record UserSummaryResponse(
        Long userId,
        String username,
        List<String> roles,
        String primaryRole,
        boolean active
) {
}
