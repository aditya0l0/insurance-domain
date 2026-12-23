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
import com.reallife.insurance.util.SearchQueryUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class BranchService {

    private final BranchMasterRepository branchMasterRepository;
    private final WingMasterRepository wingMasterRepository;
    private final PlanMasterRepository planMasterRepository;

    public BranchService(
            BranchMasterRepository branchMasterRepository,
            WingMasterRepository wingMasterRepository,
            PlanMasterRepository planMasterRepository) {
        this.branchMasterRepository = branchMasterRepository;
        this.wingMasterRepository = wingMasterRepository;
        this.planMasterRepository = planMasterRepository;
    }

    @Transactional(readOnly = true)
    public List<BranchResponse> listBranches(String search) {
        String escapedSearch = SearchQueryUtils.escapeLikePattern(search);
        List<BranchMaster> branches = escapedSearch != null
                ? branchMasterRepository.searchByCodeNameOrCity(escapedSearch)
                : branchMasterRepository.findAllByOrderByBranchCodeAsc();
        return branches.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public BranchResponse getBranch(String branchCode) {
        String normalizedCode = normalizeCode(branchCode);
        BranchMaster branch = branchMasterRepository.findById(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedCode + "' not found"));
        return toResponse(branch);
    }

    @Transactional
    public BranchResponse createBranch(BranchCreateRequest request) {
        String normalizedCode = normalizeCode(request.branchCode());
        if (branchMasterRepository.existsById(normalizedCode)) {
            throw new ResourceConflictException("Branch code '" + normalizedCode + "' already exists");
        }

        BranchMaster branch = new BranchMaster(
                normalizedCode,
                request.branchName().trim(),
                request.enterDate(),
                request.address().trim(),
                request.city().trim(),
                request.contact().trim()
        );
        return toResponse(branchMasterRepository.saveAndFlush(branch));
    }

    @Transactional
    public BranchResponse updateBranch(String branchCode, BranchUpdateRequest request) {
        String normalizedCode = normalizeCode(branchCode);
        BranchMaster branch = branchMasterRepository.findById(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedCode + "' not found"));

        branch.setBranchName(request.branchName().trim());
        branch.setEnterDate(request.enterDate());
        branch.setAddress(request.address().trim());
        branch.setCity(request.city().trim());
        branch.setContact(request.contact().trim());

        return toResponse(branchMasterRepository.saveAndFlush(branch));
    }

    @Transactional
    public void deleteBranch(String branchCode) {
        String normalizedCode = normalizeCode(branchCode);
        BranchMaster branch = branchMasterRepository.findById(normalizedCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedCode + "' not found"));

        if (wingMasterRepository.existsByBranchBranchCode(normalizedCode)) {
            throw new ResourceConflictException(
                    "Cannot delete branch '" + normalizedCode + "' because wings are assigned to it. Remove its wings first.");
        }

        if (planMasterRepository.existsByBranchBranchCode(normalizedCode)) {
            throw new ResourceConflictException(
                    "Cannot delete branch '" + normalizedCode + "' because plans are assigned to it. Remove or reassign its plans first.");
        }

        branchMasterRepository.delete(branch);
        branchMasterRepository.flush();
    }

    public static String normalizeCode(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }

    private BranchResponse toResponse(BranchMaster branch) {
        return new BranchResponse(
                branch.getBranchCode(),
                branch.getBranchName(),
                branch.getEnterDate(),
                branch.getAddress(),
                branch.getCity(),
                branch.getContact(),
                branch.getCreatedAt(),
                branch.getUpdatedAt()
        );
    }
}
