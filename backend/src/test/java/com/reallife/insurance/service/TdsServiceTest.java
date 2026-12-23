package com.reallife.insurance.service;

import com.reallife.insurance.dto.TdsCreateRequest;
import com.reallife.insurance.dto.TdsResponse;
import com.reallife.insurance.dto.TdsUpdateRequest;
import com.reallife.insurance.entity.TdsMaster;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.TdsMasterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TdsServiceTest {

    @Mock
    private TdsMasterRepository tdsMasterRepository;

    private TdsService tdsService;

    @BeforeEach
    void setUp() {
        tdsService = new TdsService(tdsMasterRepository);
    }

    @Test
    void createTdsSlabNormalizesBigDecimalScaleHalfUpAndRejectsDuplicates() {
        TdsCreateRequest request = new TdsCreateRequest(
                " tds003 ",
                new BigDecimal("25000.5"),
                new BigDecimal("7.5"),
                LocalDate.of(2026, 4, 1),
                " Senior Agent Commission TDS "
        );

        when(tdsMasterRepository.existsById("TDS003")).thenReturn(false);
        when(tdsMasterRepository.saveAndFlush(any(TdsMaster.class))).thenAnswer(inv -> {
            TdsMaster saved = inv.getArgument(0);
            assertThat(saved.isNew()).isTrue();
            assertThat(saved.getId()).isEqualTo("TDS003");
            return saved;
        });

        TdsResponse created = tdsService.createTdsSlab(request);
        assertThat(created.tdsId()).isEqualTo("TDS003");
        assertThat(created.tdsLimit()).isEqualByComparingTo("25000.50");
        assertThat(created.tdsLimit().scale()).isEqualTo(2);
        assertThat(created.tdsPercent()).isEqualByComparingTo("7.50");
        assertThat(created.tdsPercent().scale()).isEqualTo(2);
        assertThat(created.description()).isEqualTo("Senior Agent Commission TDS");

        when(tdsMasterRepository.existsById("TDS003")).thenReturn(true);
        assertThatThrownBy(() -> tdsService.createTdsSlab(request))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void normalizeDecimalUsesHalfUpRounding() {
        assertThat(TdsService.normalizeDecimal(new BigDecimal("12.345"))).isEqualTo(new BigDecimal("12.35"));
        assertThat(TdsService.normalizeDecimal(new BigDecimal("12.344"))).isEqualTo(new BigDecimal("12.34"));
    }

    @Test
    void updateAndDeleteHandleHappyAndNotFoundPaths() {
        TdsMaster existing = new TdsMaster(
                "TDS001",
                new BigDecimal("15000.00"),
                new BigDecimal("5.00"),
                LocalDate.of(2024, 4, 1),
                "Standard TDS"
        );
        when(tdsMasterRepository.findById("TDS001")).thenReturn(Optional.of(existing));
        when(tdsMasterRepository.saveAndFlush(any(TdsMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        TdsResponse updated = tdsService.updateTdsSlab("tds001", new TdsUpdateRequest(
                new BigDecimal("20000"),
                new BigDecimal("10"),
                LocalDate.of(2026, 4, 1),
                "Updated Standard TDS"
        ));
        assertThat(updated.tdsLimit()).isEqualTo(new BigDecimal("20000.00"));
        assertThat(updated.tdsPercent()).isEqualTo(new BigDecimal("10.00"));

        tdsService.deleteTdsSlab("TDS001");
        verify(tdsMasterRepository).delete(existing);
        verify(tdsMasterRepository).flush();

        when(tdsMasterRepository.findById("NOPE")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> tdsService.getTdsSlab("nope")).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> tdsService.updateTdsSlab("nope", new TdsUpdateRequest(
                BigDecimal.TEN, BigDecimal.ONE, LocalDate.of(2026, 4, 1), "x")))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> tdsService.deleteTdsSlab("nope")).isInstanceOf(ResourceNotFoundException.class);
    }
}
