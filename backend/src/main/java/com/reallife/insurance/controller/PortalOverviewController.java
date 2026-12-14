package com.reallife.insurance.controller;

import com.reallife.insurance.dto.PortalOverviewResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api")
public class PortalOverviewController {

    @GetMapping("/admin/overview")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PortalOverviewResponse> getAdminOverview(Authentication authentication) {
        return ResponseEntity.ok(new PortalOverviewResponse(
                "Admin Panel (MLM Blaster)",
                authentication.getName(),
                "ROLE_ADMIN",
                "Welcome to the Real Life Administrator Portal.",
                Instant.now()
        ));
    }

    @GetMapping("/agent/overview")
    @PreAuthorize("hasRole('AGENT')")
    public ResponseEntity<PortalOverviewResponse> getAgentOverview(Authentication authentication) {
        return ResponseEntity.ok(new PortalOverviewResponse(
                "Agent / IBO Portal",
                authentication.getName(),
                "ROLE_AGENT",
                "Welcome to the Real Life Agent & IBO Portal.",
                Instant.now()
        ));
    }

    @GetMapping("/user/overview")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<PortalOverviewResponse> getUserOverview(Authentication authentication) {
        return ResponseEntity.ok(new PortalOverviewResponse(
                "Policyholder Portal",
                authentication.getName(),
                "ROLE_USER",
                "Welcome to the Real Life Policyholder Portal.",
                Instant.now()
        ));
    }
}
