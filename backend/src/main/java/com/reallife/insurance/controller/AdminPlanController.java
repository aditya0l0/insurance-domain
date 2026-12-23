package com.reallife.insurance.controller;

import com.reallife.insurance.dto.PlanCreateRequest;
import com.reallife.insurance.dto.PlanResponse;
import com.reallife.insurance.dto.PlanStatusUpdateRequest;
import com.reallife.insurance.dto.PlanUpdateRequest;
import com.reallife.insurance.entity.PlanStatus;
import com.reallife.insurance.entity.PlanType;
import com.reallife.insurance.service.PlanService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/plans")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPlanController {

    private final PlanService planService;

    public AdminPlanController(PlanService planService) {
        this.planService = planService;
    }

    @GetMapping
    public ResponseEntity<List<PlanResponse>> listAdminPlans(
            @RequestParam(name = "branchCode", required = false) String branchCode,
            @RequestParam(name = "planType", required = false) PlanType planType,
            @RequestParam(name = "status", required = false) PlanStatus status,
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(planService.listAdminPlans(branchCode, planType, status, search));
    }

    @GetMapping("/{planCode}")
    public ResponseEntity<PlanResponse> getAdminPlan(@PathVariable String planCode) {
        return ResponseEntity.ok(planService.getAdminPlan(planCode));
    }

    @PostMapping
    public ResponseEntity<PlanResponse> createPlan(
            @Valid @RequestBody PlanCreateRequest request,
            Authentication authentication) {
        String createdBy = authentication != null ? authentication.getName() : "SYSTEM";
        return ResponseEntity.status(HttpStatus.CREATED).body(planService.createPlan(request, createdBy));
    }

    @PutMapping("/{planCode}")
    public ResponseEntity<PlanResponse> updatePlan(
            @PathVariable String planCode,
            @Valid @RequestBody PlanUpdateRequest request) {
        return ResponseEntity.ok(planService.updatePlan(planCode, request));
    }

    @PatchMapping("/{planCode}/status")
    public ResponseEntity<PlanResponse> updatePlanStatus(
            @PathVariable String planCode,
            @Valid @RequestBody PlanStatusUpdateRequest request) {
        return ResponseEntity.ok(planService.updatePlanStatus(planCode, request));
    }

    @DeleteMapping("/{planCode}")
    public ResponseEntity<Void> deletePlan(@PathVariable String planCode) {
        planService.deletePlan(planCode);
        return ResponseEntity.noContent().build();
    }
}
