package com.reallife.insurance.controller;

import com.reallife.insurance.dto.PlanResponse;
import com.reallife.insurance.entity.PlanType;
import com.reallife.insurance.service.PlanService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/plans")
public class PlanController {

    private final PlanService planService;

    public PlanController(PlanService planService) {
        this.planService = planService;
    }

    @GetMapping
    public ResponseEntity<List<PlanResponse>> listPublicActivePlans(
            @RequestParam(name = "branchCode", required = false) String branchCode,
            @RequestParam(name = "planType", required = false) PlanType planType,
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(planService.listPublicActivePlans(branchCode, planType, search));
    }

    @GetMapping("/{planCode}")
    public ResponseEntity<PlanResponse> getPublicActivePlan(@PathVariable String planCode) {
        return ResponseEntity.ok(planService.getPublicActivePlan(planCode));
    }
}
