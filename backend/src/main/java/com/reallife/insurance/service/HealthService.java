package com.reallife.insurance.service;

import com.reallife.insurance.dto.HealthResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class HealthService {

    private static final Logger log = LoggerFactory.getLogger(HealthService.class);

    private final JdbcTemplate jdbcTemplate;
    private final String applicationName;

    public HealthService(
            JdbcTemplate jdbcTemplate,
            @Value("${spring.application.name:insurance-domain-api}") String applicationName) {
        this.jdbcTemplate = jdbcTemplate;
        this.applicationName = applicationName;
    }

    public HealthResponse checkHealth() {
        Instant now = Instant.now();
        try {
            Integer probe = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            if (probe != null && probe == 1) {
                return new HealthResponse("UP", "UP", applicationName, now);
            }
            log.warn("Database health probe returned unexpected value: {}", probe);
        } catch (Exception ex) {
            log.warn("Database health probe failed: {}", ex.getMessage());
        }
        return new HealthResponse("DOWN", "DOWN", applicationName, now);
    }
}
