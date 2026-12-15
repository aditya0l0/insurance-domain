package com.reallife.insurance.service;

import com.reallife.insurance.dto.TdsCreateRequest;
import com.reallife.insurance.dto.TdsResponse;
import com.reallife.insurance.dto.TdsUpdateRequest;
import com.reallife.insurance.entity.TdsMaster;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.TdsMasterRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;

@Service
public class TdsService {

    private static final int DECIMAL_SCALE = 2;

    private final TdsMasterRepository tdsMasterRepository;

    public TdsService(TdsMasterRepository tdsMasterRepository) {
        this.tdsMasterRepository = tdsMasterRepository;
    }

    @Transactional(readOnly = true)
    public List<TdsResponse> listTdsSlabs() {
        return tdsMasterRepository.findAllByOrderByTdsIdAsc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public TdsResponse getTdsSlab(String tdsId) {
        String normalizedId = normalizeId(tdsId);
        TdsMaster slab = tdsMasterRepository.findById(normalizedId)
                .orElseThrow(() -> new ResourceNotFoundException("TDS slab '" + normalizedId + "' not found"));
        return toResponse(slab);
    }

    @Transactional
    public TdsResponse createTdsSlab(TdsCreateRequest request) {
        String normalizedId = normalizeId(request.tdsId());
        if (tdsMasterRepository.existsById(normalizedId)) {
            throw new ResourceConflictException("TDS slab '" + normalizedId + "' already exists");
        }

        TdsMaster slab = new TdsMaster(
                normalizedId,
                normalizeDecimal(request.tdsLimit()),
                normalizeDecimal(request.tdsPercent()),
                request.transDate(),
                request.description().trim()
        );
        return toResponse(tdsMasterRepository.saveAndFlush(slab));
    }

    @Transactional
    public TdsResponse updateTdsSlab(String tdsId, TdsUpdateRequest request) {
        String normalizedId = normalizeId(tdsId);
        TdsMaster slab = tdsMasterRepository.findById(normalizedId)
                .orElseThrow(() -> new ResourceNotFoundException("TDS slab '" + normalizedId + "' not found"));

        slab.setTdsLimit(normalizeDecimal(request.tdsLimit()));
        slab.setTdsPercent(normalizeDecimal(request.tdsPercent()));
        slab.setTransDate(request.transDate());
        slab.setDescription(request.description().trim());

        return toResponse(tdsMasterRepository.saveAndFlush(slab));
    }

    @Transactional
    public void deleteTdsSlab(String tdsId) {
        String normalizedId = normalizeId(tdsId);
        TdsMaster slab = tdsMasterRepository.findById(normalizedId)
                .orElseThrow(() -> new ResourceNotFoundException("TDS slab '" + normalizedId + "' not found"));
        tdsMasterRepository.delete(slab);
        tdsMasterRepository.flush();
    }

    public static BigDecimal normalizeDecimal(BigDecimal value) {
        return value.setScale(DECIMAL_SCALE, RoundingMode.HALF_UP);
    }

    private static String normalizeId(String tdsId) {
        return tdsId == null ? "" : tdsId.trim().toUpperCase(Locale.ROOT);
    }

    private TdsResponse toResponse(TdsMaster slab) {
        return new TdsResponse(
                slab.getTdsId(),
                normalizeDecimal(slab.getTdsLimit()),
                normalizeDecimal(slab.getTdsPercent()),
                slab.getTransDate(),
                slab.getDescription(),
                slab.getCreatedAt(),
                slab.getUpdatedAt()
        );
    }
}
