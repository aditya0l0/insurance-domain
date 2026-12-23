package com.reallife.insurance.service;

import com.reallife.insurance.dto.PlanCreateRequest;
import com.reallife.insurance.dto.PlanResponse;
import com.reallife.insurance.dto.PlanStatusUpdateRequest;
import com.reallife.insurance.dto.PlanUpdateRequest;
import com.reallife.insurance.entity.BranchMaster;
import com.reallife.insurance.entity.PlanMaster;
import com.reallife.insurance.entity.PlanStatus;
import com.reallife.insurance.entity.PlanType;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.BranchMasterRepository;
import com.reallife.insurance.repository.PlanMasterRepository;
import com.reallife.insurance.util.SearchQueryUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;

@Service
public class PlanService {

    private static final int DECIMAL_SCALE = 2;

    private final PlanMasterRepository planMasterRepository;
    private final BranchMasterRepository branchMasterRepository;

    public PlanService(
            PlanMasterRepository planMasterRepository,
            BranchMasterRepository branchMasterRepository) {
        this.planMasterRepository = planMasterRepository;
        this.branchMasterRepository = branchMasterRepository;
    }

    @Transactional(readOnly = true)
    public List<PlanResponse> listPublicActivePlans(String branchCode, PlanType planType, String search) {
        String normalizedBranch = normalizeOptionalCode(branchCode);
        String escapedSearch = SearchQueryUtils.escapeLikePattern(search);
        return planMasterRepository.findFilteredPlans(normalizedBranch, planType, PlanStatus.Active, escapedSearch)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PlanResponse getPublicActivePlan(String planCode) {
        String normalizedCode = normalizeCode(planCode);
        PlanMaster plan = planMasterRepository.findWithBranchByPlanCodeAndStatus(normalizedCode, PlanStatus.Active)
                .orElseThrow(() -> new ResourceNotFoundException("Active plan '" + normalizedCode + "' not found"));
        return toResponse(plan);
    }

    @Transactional(readOnly = true)
    public List<PlanResponse> listAdminPlans(
            String branchCode,
            PlanType planType,
            PlanStatus status,
            String search) {
        String normalizedBranch = normalizeOptionalCode(branchCode);
        String escapedSearch = SearchQueryUtils.escapeLikePattern(search);
        return planMasterRepository.findFilteredPlans(normalizedBranch, planType, status, escapedSearch)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PlanResponse getAdminPlan(String planCode) {
        String normalizedCode = normalizeCode(planCode);
        PlanMaster plan = planMasterRepository.findWithBranchByPlanCode(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Plan '" + normalizedCode + "' not found"));
        return toResponse(plan);
    }

    @Transactional
    public PlanResponse createPlan(PlanCreateRequest request, String createdBy) {
        String normalizedCode = normalizeCode(request.planCode());
        if (planMasterRepository.existsById(normalizedCode)) {
            throw new ResourceConflictException("Plan code '" + normalizedCode + "' already exists");
        }

        String normalizedBranchCode = normalizeCode(request.branchCode());
        BranchMaster branch = branchMasterRepository.findById(normalizedBranchCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedBranchCode + "' not found"));

        String actor = (createdBy == null || createdBy.isBlank()) ? "SYSTEM" : createdBy.trim();
        PlanStatus status = request.status() != null ? request.status() : PlanStatus.Active;

        PlanMaster plan = new PlanMaster(
                normalizedCode,
                request.planName().trim(),
                request.planType(),
                request.policyPeriod(),
                normalizeDecimal(request.interestRate()),
                normalizeDecimal(request.totalAmt()),
                normalizeDecimal(request.returnAmt()),
                actor,
                request.createdDate(),
                request.details().trim(),
                status,
                branch
        );
        return toResponse(planMasterRepository.saveAndFlush(plan));
    }

    @Transactional
    public PlanResponse updatePlan(String planCode, PlanUpdateRequest request) {
        String normalizedCode = normalizeCode(planCode);
        PlanMaster existing = planMasterRepository.findWithBranchByPlanCode(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Plan '" + normalizedCode + "' not found"));

        String normalizedBranchCode = normalizeCode(request.branchCode());
        BranchMaster branch = branchMasterRepository.findById(normalizedBranchCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedBranchCode + "' not found"));

        existing.setPlanName(request.planName().trim());
        existing.setPlanType(request.planType());
        existing.setPolicyPeriod(request.policyPeriod());
        existing.setInterestRate(normalizeDecimal(request.interestRate()));
        existing.setTotalAmt(normalizeDecimal(request.totalAmt()));
        existing.setReturnAmt(normalizeDecimal(request.returnAmt()));
        existing.setCreatedDate(request.createdDate());
        existing.setDetails(request.details().trim());
        existing.setStatus(request.status());
        existing.setBranch(branch);

        return toResponse(planMasterRepository.saveAndFlush(existing));
    }

    @Transactional
    public PlanResponse updatePlanStatus(String planCode, PlanStatusUpdateRequest request) {
        String normalizedCode = normalizeCode(planCode);
        PlanMaster existing = planMasterRepository.findWithBranchByPlanCode(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Plan '" + normalizedCode + "' not found"));

        existing.setStatus(request.status());
        return toResponse(planMasterRepository.saveAndFlush(existing));
    }

    @Transactional
    public void deletePlan(String planCode) {
        String normalizedCode = normalizeCode(planCode);
        PlanMaster existing = planMasterRepository.findById(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Plan '" + normalizedCode + "' not found"));
        planMasterRepository.delete(existing);
        planMasterRepository.flush();
    }

    public static BigDecimal normalizeDecimal(BigDecimal value) {
        return value.setScale(DECIMAL_SCALE, RoundingMode.HALF_UP);
    }

    public static String normalizeCode(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }

    private static String normalizeOptionalCode(String code) {
        if (code == null || code.isBlank()) {
            return null;
        }
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private PlanResponse toResponse(PlanMaster plan) {
        return new PlanResponse(
                plan.getPlanCode(),
                plan.getPlanName(),
                plan.getPlanType(),
                plan.getPolicyPeriod(),
                normalizeDecimal(plan.getInterestRate()),
                normalizeDecimal(plan.getTotalAmt()),
                normalizeDecimal(plan.getReturnAmt()),
                plan.getCreatedBy(),
                plan.getCreatedDate(),
                plan.getDetails(),
                plan.getStatus(),
                plan.getBranch().getBranchCode(),
                plan.getBranch().getBranchName(),
                plan.getCreatedAt(),
                plan.getUpdatedAt()
        );
    }
}
