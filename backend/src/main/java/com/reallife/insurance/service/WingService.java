package com.reallife.insurance.service;

import com.reallife.insurance.dto.WingRequest;
import com.reallife.insurance.dto.WingResponse;
import com.reallife.insurance.entity.BranchMaster;
import com.reallife.insurance.entity.WingMaster;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.BranchMasterRepository;
import com.reallife.insurance.repository.WingMasterRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class WingService {

    private final WingMasterRepository wingMasterRepository;
    private final BranchMasterRepository branchMasterRepository;

    public WingService(
            WingMasterRepository wingMasterRepository,
            BranchMasterRepository branchMasterRepository) {
        this.wingMasterRepository = wingMasterRepository;
        this.branchMasterRepository = branchMasterRepository;
    }

    @Transactional(readOnly = true)
    public List<WingResponse> listWings(String branchCode) {
        List<WingMaster> wings = (branchCode != null && !branchCode.isBlank())
                ? wingMasterRepository.findByBranchBranchCodeOrderByWingAsc(normalize(branchCode))
                : wingMasterRepository.findAllByOrderByBranchBranchCodeAscWingAsc();
        return wings.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public WingResponse getWing(Long wingId) {
        WingMaster wing = wingMasterRepository.findWithBranchByWingId(wingId)
                .orElseThrow(() -> new ResourceNotFoundException("Wing with ID " + wingId + " not found"));
        return toResponse(wing);
    }

    @Transactional
    public WingResponse createWing(WingRequest request) {
        String normalizedBranchCode = normalize(request.branchCode());
        String normalizedWing = normalize(request.wing());

        BranchMaster branch = branchMasterRepository.findById(normalizedBranchCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedBranchCode + "' not found"));

        if (wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCase(normalizedBranchCode, normalizedWing)) {
            throw new ResourceConflictException(
                    "Wing '" + normalizedWing + "' already exists for branch '" + normalizedBranchCode + "'");
        }

        WingMaster wing = new WingMaster(normalizedWing, branch);
        return toResponse(wingMasterRepository.saveAndFlush(wing));
    }

    @Transactional
    public WingResponse updateWing(Long wingId, WingRequest request) {
        WingMaster existing = wingMasterRepository.findWithBranchByWingId(wingId)
                .orElseThrow(() -> new ResourceNotFoundException("Wing with ID " + wingId + " not found"));

        String normalizedBranchCode = normalize(request.branchCode());
        String normalizedWing = normalize(request.wing());

        BranchMaster branch = branchMasterRepository.findById(normalizedBranchCode)
                .orElseThrow(() -> new ResourceNotFoundException("Branch '" + normalizedBranchCode + "' not found"));

        if (wingMasterRepository.existsByBranchBranchCodeAndWingIgnoreCaseAndWingIdNot(
                normalizedBranchCode, normalizedWing, wingId)) {
            throw new ResourceConflictException(
                    "Wing '" + normalizedWing + "' already exists for branch '" + normalizedBranchCode + "'");
        }

        existing.setWing(normalizedWing);
        existing.setBranch(branch);

        return toResponse(wingMasterRepository.saveAndFlush(existing));
    }

    @Transactional
    public void deleteWing(Long wingId) {
        WingMaster existing = wingMasterRepository.findById(wingId)
                .orElseThrow(() -> new ResourceNotFoundException("Wing with ID " + wingId + " not found"));
        wingMasterRepository.delete(existing);
        wingMasterRepository.flush();
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
    }

    private WingResponse toResponse(WingMaster wing) {
        return new WingResponse(
                wing.getWingId(),
                wing.getWing(),
                wing.getBranch().getBranchCode(),
                wing.getBranch().getBranchName(),
                wing.getCreatedAt(),
                wing.getUpdatedAt()
        );
    }
}
