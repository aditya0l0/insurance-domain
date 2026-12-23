package com.reallife.insurance.controller;

import com.reallife.insurance.dto.CompanyInfoResponse;
import com.reallife.insurance.dto.PortalOverviewResponse;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.service.CompanyInfoService;
import org.springframework.beans.factory.ObjectProvider;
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

    private final ObjectProvider<CompanyInfoService> companyInfoServiceProvider;

    public PortalOverviewController(ObjectProvider<CompanyInfoService> companyInfoServiceProvider) {
        this.companyInfoServiceProvider = companyInfoServiceProvider;
    }

    @GetMapping("/admin/overview")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PortalOverviewResponse> getAdminOverview(Authentication authentication) {
        return ResponseEntity.ok(new PortalOverviewResponse(
                "Admin Panel (MLM Blaster)",
                authentication.getName(),
                "ROLE_ADMIN",
                buildWelcomeMessage("Administrator Portal"),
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
                buildWelcomeMessage("Agent & IBO Portal"),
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
                buildWelcomeMessage("Policyholder Portal"),
                Instant.now()
        ));
    }

    private String buildWelcomeMessage(String portalLabel) {
        String companyName = resolveCompanyName();
        if (companyName == null || companyName.isBlank()) {
            return "Welcome to the " + portalLabel + ".";
        }
        return "Welcome to the " + companyName + " " + portalLabel + ".";
    }

    private String resolveCompanyName() {
        CompanyInfoService companyInfoService = companyInfoServiceProvider.getIfAvailable();
        if (companyInfoService == null) {
            return null;
        }
        try {
            CompanyInfoResponse info = companyInfoService.getCompanyInfo();
            return info != null ? info.companyName() : null;
        } catch (ResourceNotFoundException ex) {
            return null;
        }
    }
}
