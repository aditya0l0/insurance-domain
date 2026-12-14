package com.reallife.insurance.service;

import com.reallife.insurance.dto.HealthResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class HealthServiceTest {

    @Mock
    private JdbcTemplate jdbcTemplate;

    private HealthService healthService;

    @BeforeEach
    void setUp() {
        healthService = new HealthService(jdbcTemplate, "insurance-domain-api");
    }

    @Test
    void checkHealthReturnsUpWhenDatabaseProbeSucceeds() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class)).thenReturn(1);

        HealthResponse response = healthService.checkHealth();

        assertThat(response.status()).isEqualTo("UP");
        assertThat(response.database()).isEqualTo("UP");
        assertThat(response.application()).isEqualTo("insurance-domain-api");
        assertThat(response.timestamp()).isNotNull();
    }

    @Test
    void checkHealthReturnsDownWhenDatabaseProbeThrowsException() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new DataAccessResourceFailureException("Connection refused"));

        HealthResponse response = healthService.checkHealth();

        assertThat(response.status()).isEqualTo("DOWN");
        assertThat(response.database()).isEqualTo("DOWN");
        assertThat(response.application()).isEqualTo("insurance-domain-api");
        assertThat(response.timestamp()).isNotNull();
    }

    @Test
    void checkHealthReturnsDownWhenDatabaseProbeReturnsUnexpectedResult() {
        when(jdbcTemplate.queryForObject("SELECT 1", Integer.class)).thenReturn(null);

        HealthResponse response = healthService.checkHealth();

        assertThat(response.status()).isEqualTo("DOWN");
        assertThat(response.database()).isEqualTo("DOWN");
        assertThat(response.timestamp()).isNotNull();
    }
}
