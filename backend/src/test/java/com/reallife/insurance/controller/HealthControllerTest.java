package com.reallife.insurance.controller;

import com.reallife.insurance.config.CorsConfig;
import com.reallife.insurance.dto.HealthResponse;
import com.reallife.insurance.exception.GlobalExceptionHandler;
import com.reallife.insurance.security.CustomUserDetailsService;
import com.reallife.insurance.security.JwtAuthenticationFilter;
import com.reallife.insurance.security.JwtTokenService;
import com.reallife.insurance.security.RestAccessDeniedHandler;
import com.reallife.insurance.security.RestAuthenticationEntryPoint;
import com.reallife.insurance.security.SecurityConfig;
import com.reallife.insurance.service.HealthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = HealthController.class)
@Import({
        CorsConfig.class,
        SecurityConfig.class,
        JwtTokenService.class,
        JwtAuthenticationFilter.class,
        RestAuthenticationEntryPoint.class,
        RestAccessDeniedHandler.class,
        GlobalExceptionHandler.class
})
@ActiveProfiles("test")
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HealthService healthService;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @Test
    void getHealthRemainsPublicWithoutJwtWhenHealthy() throws Exception {
        Instant now = Instant.parse("2026-12-14T10:30:00Z");
        when(healthService.checkHealth())
                .thenReturn(new HealthResponse("UP", "UP", "insurance-domain-api", now));

        mockMvc.perform(get("/api/health").header(HttpHeaders.ORIGIN, "http://localhost:5173"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").value("UP"))
                .andExpect(jsonPath("$.application").value("insurance-domain-api"))
                .andExpect(jsonPath("$.timestamp").value("2026-12-14T10:30:00Z"));
    }

    @Test
    void getHealthReturnsServiceUnavailableWhenDatabaseDown() throws Exception {
        Instant now = Instant.parse("2026-12-14T10:35:00Z");
        when(healthService.checkHealth())
                .thenReturn(new HealthResponse("DOWN", "DOWN", "insurance-domain-api", now));

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value("DOWN"))
                .andExpect(jsonPath("$.database").value("DOWN"))
                .andExpect(jsonPath("$.application").value("insurance-domain-api"))
                .andExpect(jsonPath("$.timestamp").value("2026-12-14T10:35:00Z"));
    }

    @Test
    void corsPreflightAllowsConfiguredFrontendOrigin() throws Exception {
        mockMvc.perform(options("/api/health")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
    }

    @Test
    void unauthenticatedUnknownApiRouteReturnsUnauthorizedProblemDetail() throws Exception {
        mockMvc.perform(get("/api/nonexistent"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("Unauthorized"))
                .andExpect(jsonPath("$.instance").value("/api/nonexistent"));
    }

    @Test
    @WithMockUser(username = "admin", roles = "ADMIN")
    void authenticatedUnknownApiRouteReturnsRfc7807NotFoundProblemDetail() throws Exception {
        mockMvc.perform(get("/api/nonexistent"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.title").value("Resource Not Found"))
                .andExpect(jsonPath("$.detail").value("The requested resource was not found"))
                .andExpect(jsonPath("$.instance").value("/api/nonexistent"))
                .andExpect(jsonPath("$.timestamp").exists());
    }
}
