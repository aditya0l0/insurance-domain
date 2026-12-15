package com.reallife.insurance.service;

import com.reallife.insurance.dto.WingRequest;
import com.reallife.insurance.dto.WingResponse;
import com.reallife.insurance.entity.BranchMaster;
import com.reallife.insurance.entity.WingMaster;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.BranchMasterRepository;
import com.reallife.insurance.repository.WingMasterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WingServiceTest {

    @Mock
    private WingMasterRepository wingMasterRepository;

    @Mock
    private BranchMasterRepository branchMasterRepository;

    private WingService wingService;
    private BranchMaster hoBranch;
    private BranchMaster brBranch;

    @BeforeEach
    void setUp() {
        wingService = new WingService(wingMasterRepository, branchMasterRepository);
        hoBranch = new BranchMaster("HO001", "Head Office - Mumbai", LocalDate.of(2024, 4, 1),
                "Nariman Point", "Mumbai", "02240012200");
        brBranch = new BranchMaster("BR001", "Pune Regional Branch", LocalDate.of(2024, 6, 15),
                "FC Road", "Pune", "02025531100");
    }

    @Test
    void createWingAllowsSameWingCodeAcrossDifferentBranches() {
        when(branchMasterRepository.findById("HO001")).thenReturn(Optional.of(hoBranch));
        when(branchMasterRepository.findById("BR001")).thenReturn(Optional.of(brBranch));
        when(wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCase("HO001", "A")).thenReturn(false);
        when(wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCase("BR001", "A")).thenReturn(false);
        when(wingMasterRepository.saveAndFlush(any(WingMaster.class))).thenAnswer(inv -> {
            WingMaster wing = inv.getArgument(0);
            ReflectionTestUtils.setField(wing, "wingId", wing.getBranch().getBranchCode().equals("HO001") ? 1L : 2L);
            return wing;
        });

        WingResponse hoWingA = wingService.createWing(new WingRequest("ho001", "a"));
        WingResponse brWingA = wingService.createWing(new WingRequest("br001", "a"));

        assertThat(hoWingA.branchCode()).isEqualTo("HO001");
        assertThat(hoWingA.wing()).isEqualTo("A");
        assertThat(brWingA.branchCode()).isEqualTo("BR001");
        assertThat(brWingA.wing()).isEqualTo("A");
    }

    @Test
    void createWingRejectsMissingBranchAndDuplicateBranchWing() {
        when(branchMasterRepository.findById("UNKNOWN")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> wingService.createWing(new WingRequest("UNKNOWN", "A")))
                .isInstanceOf(ResourceNotFoundException.class);

        when(branchMasterRepository.findById("HO001")).thenReturn(Optional.of(hoBranch));
        when(wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCase("HO001", "A")).thenReturn(true);
        assertThatThrownBy(() -> wingService.createWing(new WingRequest("HO001", "a")))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void updateWingHandlesHappyPathAndDuplicateConflict() {
        WingMaster existing = new WingMaster("A", hoBranch);
        ReflectionTestUtils.setField(existing, "wingId", 10L);

        when(wingMasterRepository.findWithBranchByWingId(10L)).thenReturn(Optional.of(existing));
        when(branchMasterRepository.findById("BR001")).thenReturn(Optional.of(brBranch));
        when(wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCaseAndWingIdNot("BR001", "C", 10L))
                .thenReturn(false);
        when(wingMasterRepository.saveAndFlush(any(WingMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        WingResponse updated = wingService.updateWing(10L, new WingRequest("br001", "c"));
        assertThat(updated.branchCode()).isEqualTo("BR001");
        assertThat(updated.wing()).isEqualTo("C");

        when(wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCaseAndWingIdNot("BR001", "B", 10L))
                .thenReturn(true);
        assertThatThrownBy(() -> wingService.updateWing(10L, new WingRequest("BR001", "B")))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void listAndDeleteWingBehaveCorrectly() {
        WingMaster existing = new WingMaster("A", hoBranch);
        ReflectionTestUtils.setField(existing, "wingId", 5L);

        when(wingMasterRepository.findByBranchBranchCodeOrderByWingAsc("HO001")).thenReturn(List.of(existing));
        assertThat(wingService.listWings("ho001")).hasSize(1);

        when(wingMasterRepository.findById(5L)).thenReturn(Optional.of(existing));
        wingService.deleteWing(5L);
        verify(wingMasterRepository).delete(existing);
        verify(wingMasterRepository).flush();

        when(wingMasterRepository.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> wingService.deleteWing(99L))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
