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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlanServiceTest {

    @Mock
    private PlanMasterRepository planMasterRepository;

    @Mock
    private BranchMasterRepository branchMasterRepository;

    private PlanService planService;
    private BranchMaster hoBranch;
    private BranchMaster brBranch;
    private PlanMaster activeRdPlan;

    @BeforeEach
    void setUp() {
        planService = new PlanService(planMasterRepository, branchMasterRepository);
        hoBranch = new BranchMaster("HO001", "Head Office - Mumbai", LocalDate.of(2024, 4, 1),
                "Nariman Point", "Mumbai", "02240012200");
        brBranch = new BranchMaster("BR001", "Pune Regional Branch", LocalDate.of(2024, 6, 15),
                "FC Road", "Pune", "02025531100");
        activeRdPlan = new PlanMaster(
                "RD001",
                "Secure Future Recurring Deposit",
                PlanType.RD,
                5,
                new BigDecimal("8.50"),
                new BigDecimal("60000.00"),
                new BigDecimal("74500.00"),
                "admin",
                LocalDate.of(2024, 4, 1),
                "Disciplined 5-year recurring deposit plan.",
                PlanStatus.Active,
                hoBranch
        );
    }

    @Test
    void publicReadMethodsRestrictToActivePlansAndEscapeSearchWildcards() {
        when(planMasterRepository.findFilteredPlans("HO001", PlanType.RD, PlanStatus.Active, "100\\%\\_plan"))
                .thenReturn(List.of(activeRdPlan));

        List<PlanResponse> publicList = planService.listPublicActivePlans(" ho001 ", PlanType.RD, " 100%_plan ");
        assertThat(publicList).hasSize(1);
        assertThat(publicList.getFirst().planCode()).isEqualTo("RD001");
        assertThat(publicList.getFirst().interestRate()).isEqualTo(new BigDecimal("8.50"));

        when(planMasterRepository.findWithBranchByPlanCodeAndStatus("RD001", PlanStatus.Active))
                .thenReturn(Optional.of(activeRdPlan));
        assertThat(planService.getPublicActivePlan("rd001").planCode()).isEqualTo("RD001");

        when(planMasterRepository.findWithBranchByPlanCodeAndStatus("INACT01", PlanStatus.Active))
                .thenReturn(Optional.empty());
        assertThatThrownBy(() -> planService.getPublicActivePlan("inact01"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void adminListPassesAllOptionalFiltersIncludingInactive() {
        when(planMasterRepository.findFilteredPlans(null, null, PlanStatus.Inactive, null))
                .thenReturn(List.of());

        assertThat(planService.listAdminPlans("  ", null, PlanStatus.Inactive, "   ")).isEmpty();
        verify(planMasterRepository).findFilteredPlans(null, null, PlanStatus.Inactive, null);
    }

    @Test
    void createPlanNormalizesCodesAndDecimalsCapturesCreatedByAndGuardsDuplicatesAndMissingBranch() {
        PlanCreateRequest request = new PlanCreateRequest(
                " rd099 ",
                " Smart Growth RD ",
                PlanType.RD,
                5,
                new BigDecimal("8.255"),
                new BigDecimal("50000"),
                new BigDecimal("62000.5"),
                LocalDate.of(2026, 4, 1),
                " Flexible 5-year recurring savings plan. ",
                " ho001 ",
                null
        );

        when(planMasterRepository.existsById("RD099")).thenReturn(false);
        when(branchMasterRepository.findById("HO001")).thenReturn(Optional.of(hoBranch));
        when(planMasterRepository.saveAndFlush(any(PlanMaster.class))).thenAnswer(inv -> {
            PlanMaster saved = inv.getArgument(0);
            assertThat(saved.isNew()).isTrue();
            assertThat(saved.getId()).isEqualTo("RD099");
            return saved;
        });

        PlanResponse created = planService.createPlan(request, "admin");
        assertThat(created.planCode()).isEqualTo("RD099");
        assertThat(created.branchCode()).isEqualTo("HO001");
        assertThat(created.createdBy()).isEqualTo("admin");
        assertThat(created.status()).isEqualTo(PlanStatus.Active);
        assertThat(created.interestRate()).isEqualTo(new BigDecimal("8.26"));
        assertThat(created.totalAmt()).isEqualTo(new BigDecimal("50000.00"));
        assertThat(created.returnAmt()).isEqualTo(new BigDecimal("62000.50"));

        // Duplicate plan code -> 409
        when(planMasterRepository.existsById("RD099")).thenReturn(true);
        assertThatThrownBy(() -> planService.createPlan(request, "admin"))
                .isInstanceOf(ResourceConflictException.class);

        // Missing branch -> 404
        when(planMasterRepository.existsById("RD099")).thenReturn(false);
        when(branchMasterRepository.findById("HO001")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> planService.createPlan(request, "admin"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updatePlanPreservesCreatedByAndUpdatesMutableFields() {
        when(planMasterRepository.findWithBranchByPlanCode("RD001")).thenReturn(Optional.of(activeRdPlan));
        when(branchMasterRepository.findById("BR001")).thenReturn(Optional.of(brBranch));
        when(planMasterRepository.saveAndFlush(any(PlanMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        PlanUpdateRequest updateRequest = new PlanUpdateRequest(
                "Updated RD Plan",
                PlanType.ENDOWMENT,
                7,
                new BigDecimal("9.1"),
                new BigDecimal("70000"),
                new BigDecimal("95000.5"),
                LocalDate.of(2025, 1, 1),
                "Updated maturity terms and benefits.",
                "br001",
                PlanStatus.Inactive
        );

        PlanResponse updated = planService.updatePlan("rd001", updateRequest);
        assertThat(updated.planCode()).isEqualTo("RD001");
        assertThat(updated.createdBy()).isEqualTo("admin");
        assertThat(updated.planName()).isEqualTo("Updated RD Plan");
        assertThat(updated.planType()).isEqualTo(PlanType.ENDOWMENT);
        assertThat(updated.branchCode()).isEqualTo("BR001");
        assertThat(updated.interestRate()).isEqualTo(new BigDecimal("9.10"));
        assertThat(updated.totalAmt()).isEqualTo(new BigDecimal("70000.00"));
        assertThat(updated.returnAmt()).isEqualTo(new BigDecimal("95000.50"));
        assertThat(updated.status()).isEqualTo(PlanStatus.Inactive);
    }

    @Test
    void statusToggleAndDeleteHandleHappyAndMissingPaths() {
        when(planMasterRepository.findWithBranchByPlanCode("RD001")).thenReturn(Optional.of(activeRdPlan));
        when(planMasterRepository.saveAndFlush(any(PlanMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        PlanResponse deactivated = planService.updatePlanStatus("rd001", new PlanStatusUpdateRequest(PlanStatus.Inactive));
        assertThat(deactivated.status()).isEqualTo(PlanStatus.Inactive);

        PlanResponse reactivated = planService.updatePlanStatus("rd001", new PlanStatusUpdateRequest(PlanStatus.Active));
        assertThat(reactivated.status()).isEqualTo(PlanStatus.Active);

        when(planMasterRepository.findById("RD001")).thenReturn(Optional.of(activeRdPlan));
        planService.deletePlan("rd001");
        verify(planMasterRepository).delete(activeRdPlan);
        verify(planMasterRepository).flush();

        when(planMasterRepository.findWithBranchByPlanCode("NOPE")).thenReturn(Optional.empty());
        when(planMasterRepository.findById("NOPE")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> planService.getAdminPlan("nope")).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> planService.updatePlanStatus("nope", new PlanStatusUpdateRequest(PlanStatus.Inactive)))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> planService.deletePlan("nope")).isInstanceOf(ResourceNotFoundException.class);
    }
}
