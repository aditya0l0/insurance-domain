package com.reallife.insurance.service;

import com.reallife.insurance.dto.BranchCreateRequest;
import com.reallife.insurance.dto.BranchResponse;
import com.reallife.insurance.dto.BranchUpdateRequest;
import com.reallife.insurance.entity.BranchMaster;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.BranchMasterRepository;
import com.reallife.insurance.repository.PlanMasterRepository;
import com.reallife.insurance.repository.WingMasterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BranchServiceTest {

    @Mock
    private BranchMasterRepository branchMasterRepository;

    @Mock
    private WingMasterRepository wingMasterRepository;

    @Mock
    private PlanMasterRepository planMasterRepository;

    private BranchService branchService;

    @BeforeEach
    void setUp() {
        branchService = new BranchService(branchMasterRepository, wingMasterRepository, planMasterRepository);
    }

    @Test
    void listBranchesUsesOrderedListOrEscapedSearchHelper() {
        BranchMaster ho = new BranchMaster("HO001", "Head Office - Mumbai", LocalDate.of(2024, 4, 1),
                "Nariman Point", "Mumbai", "02240012200");
        when(branchMasterRepository.findAllByOrderByBranchCodeAsc()).thenReturn(List.of(ho));
        when(branchMasterRepository.searchByCodeNameOrCity("Mumbai")).thenReturn(List.of(ho));
        when(branchMasterRepository.searchByCodeNameOrCity("100\\%\\_\\\\test")).thenReturn(List.of());

        assertThat(branchService.listBranches(null)).hasSize(1);
        assertThat(branchService.listBranches("  Mumbai  ")).hasSize(1);
        assertThat(branchService.listBranches("100%_\\test")).isEmpty();

        verify(branchMasterRepository).findAllByOrderByBranchCodeAsc();
        verify(branchMasterRepository).searchByCodeNameOrCity("Mumbai");
        verify(branchMasterRepository).searchByCodeNameOrCity("100\\%\\_\\\\test");
    }

    @Test
    void createBranchNormalizesCodeImplementsPersistableAndRejectsDuplicate() {
        BranchCreateRequest request = new BranchCreateRequest(
                " br002 ",
                " Nagpur Branch ",
                LocalDate.of(2025, 1, 10),
                " Civil Lines ",
                " Nagpur ",
                " 07122554400 "
        );

        assertThat(request.branchCode()).isEqualTo("br002");
        assertThat(request.branchName()).isEqualTo("Nagpur Branch");

        when(branchMasterRepository.existsById("BR002")).thenReturn(false);
        when(branchMasterRepository.saveAndFlush(any(BranchMaster.class))).thenAnswer(inv -> {
            BranchMaster saved = inv.getArgument(0);
            assertThat(saved.isNew()).isTrue();
            assertThat(saved.getId()).isEqualTo("BR002");
            return saved;
        });

        BranchResponse response = branchService.createBranch(request);
        assertThat(response.branchCode()).isEqualTo("BR002");
        assertThat(response.branchName()).isEqualTo("Nagpur Branch");
        assertThat(response.city()).isEqualTo("Nagpur");

        when(branchMasterRepository.existsById("BR002")).thenReturn(true);
        assertThatThrownBy(() -> branchService.createBranch(request))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("BR002");
    }

    @Test
    void updateBranchUpdatesFieldsAndThrowsWhenMissing() {
        BranchMaster existing = new BranchMaster("BR001", "Old Name", LocalDate.of(2024, 6, 15),
                "Old Address", "Pune", "02011111111");
        BranchUpdateRequest updateRequest = new BranchUpdateRequest(
                "Pune Main Branch",
                LocalDate.of(2024, 6, 20),
                "FC Road, Shivajinagar",
                "Pune",
                "02025531100"
        );

        when(branchMasterRepository.findById("BR001")).thenReturn(Optional.of(existing));
        when(branchMasterRepository.saveAndFlush(any(BranchMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        BranchResponse updated = branchService.updateBranch("br001", updateRequest);
        assertThat(updated.branchName()).isEqualTo("Pune Main Branch");
        assertThat(updated.address()).isEqualTo("FC Road, Shivajinagar");

        when(branchMasterRepository.findById("MISSING")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> branchService.updateBranch("missing", updateRequest))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void deleteBranchRejectsWhenWingsOrPlansExistAndSucceedsWhenUnreferenced() {
        BranchMaster ho = new BranchMaster("HO001", "Head Office", LocalDate.of(2024, 4, 1),
                "Nariman Point", "Mumbai", "02240012200");
        when(branchMasterRepository.findById("HO001")).thenReturn(Optional.of(ho));
        when(wingMasterRepository.existsByBranchBranchCode("HO001")).thenReturn(true);

        assertThatThrownBy(() -> branchService.deleteBranch("ho001"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("wings");
        verify(branchMasterRepository, never()).delete(any());

        when(wingMasterRepository.existsByBranchBranchCode("HO001")).thenReturn(false);
        when(planMasterRepository.existsByBranchBranchCode("HO001")).thenReturn(true);

        assertThatThrownBy(() -> branchService.deleteBranch("HO001"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("plans");
        verify(branchMasterRepository, never()).delete(any());

        when(planMasterRepository.existsByBranchBranchCode("HO001")).thenReturn(false);
        branchService.deleteBranch("HO001");
        verify(branchMasterRepository).delete(ho);
        verify(branchMasterRepository).flush();
    }

    @Test
    void getAndDeleteThrowNotFoundForUnknownBranch() {
        when(branchMasterRepository.findById("NOPE")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> branchService.getBranch("nope"))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> branchService.deleteBranch("nope"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
