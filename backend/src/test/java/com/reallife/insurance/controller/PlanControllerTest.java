package com.reallife.insurance.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.reallife.insurance.config.CorsConfig;
import com.reallife.insurance.dto.PlanResponse;
import com.reallife.insurance.entity.PlanStatus;
import com.reallife.insurance.entity.PlanType;
import com.reallife.insurance.entity.RoleMaster;
import com.reallife.insurance.entity.SecurityQuestion;
import com.reallife.insurance.entity.UserLogin;
import com.reallife.insurance.exception.GlobalExceptionHandler;
import com.reallife.insurance.exception.ResourceConflictException;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.UserLoginRepository;
import com.reallife.insurance.security.CustomUserDetailsService;
import com.reallife.insurance.security.JwtAuthenticationFilter;
import com.reallife.insurance.security.JwtTokenService;
import com.reallife.insurance.security.RestAccessDeniedHandler;
import com.reallife.insurance.security.RestAuthenticationEntryPoint;
import com.reallife.insurance.security.SecurityConfig;
import com.reallife.insurance.service.PlanService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {PlanController.class, AdminPlanController.class})
@Import({
        CorsConfig.class,
        SecurityConfig.class,
        JwtTokenService.class,
        JwtAuthenticationFilter.class,
        CustomUserDetailsService.class,
        RestAuthenticationEntryPoint.class,
        RestAccessDeniedHandler.class,
        GlobalExceptionHandler.class
})
@ActiveProfiles("test")
class PlanControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenService jwtTokenService;

    @MockitoBean
    private UserLoginRepository userLoginRepository;

    @MockitoBean
    private PlanService planService;

    private String adminToken;
    private String agentToken;
    private String userToken;

    private PlanResponse rdPlan;
    private PlanResponse inactivePlan;

    @BeforeEach
    void setUp() {
        UserLogin admin = buildUser(1L, "admin", "ROLE_ADMIN");
        UserLogin agent = buildUser(2L, "agent001", "ROLE_AGENT");
        UserLogin user = buildUser(3L, "user001", "ROLE_USER");

        when(userLoginRepository.findByUsernameWithRoles("admin")).thenReturn(Optional.of(admin));
        when(userLoginRepository.findByUsernameWithRoles("agent001")).thenReturn(Optional.of(agent));
        when(userLoginRepository.findByUsernameWithRoles("user001")).thenReturn(Optional.of(user));

        adminToken = jwtTokenService.generateToken(1L, "admin", List.of("ROLE_ADMIN")).token();
        agentToken = jwtTokenService.generateToken(2L, "agent001", List.of("ROLE_AGENT")).token();
        userToken = jwtTokenService.generateToken(3L, "user001", List.of("ROLE_USER")).token();

        rdPlan = new PlanResponse(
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
                "HO001",
                "Head Office - Mumbai",
                Instant.parse("2026-12-23T05:00:00Z"),
                Instant.parse("2026-12-23T05:00:00Z")
        );

        inactivePlan = new PlanResponse(
                "RD099",
                "Retired RD Plan",
                PlanType.RD,
                5,
                new BigDecimal("8.00"),
                new BigDecimal("50000.00"),
                new BigDecimal("60000.00"),
                "admin",
                LocalDate.of(2024, 4, 1),
                "Retired plan no longer open publicly.",
                PlanStatus.Inactive,
                "HO001",
                "Head Office - Mumbai",
                Instant.parse("2026-12-23T05:00:00Z"),
                Instant.parse("2026-12-23T05:00:00Z")
        );
    }

    private UserLogin buildUser(Long id, String username, String roleName) {
        SecurityQuestion q = new SecurityQuestion("Q001", "Question");
        UserLogin user = new UserLogin(username, "hash", null, q, "ans", true);
        ReflectionTestUtils.setField(user, "userId", id);
        user.getRoles().add(new RoleMaster(user, null, roleName, LocalDate.of(2026, 12, 23), "SYSTEM"));
        return user;
    }

    @Test
    void publicPlanEndpointsServeActivePlansWithStringDecimalsAndHideInactivePlans() throws Exception {
        when(planService.listPublicActivePlans(null, null, null)).thenReturn(List.of(rdPlan));
        when(planService.getPublicActivePlan("RD001")).thenReturn(rdPlan);
        when(planService.getPublicActivePlan("RD099"))
                .thenThrow(new ResourceNotFoundException("Active plan 'RD099' not found"));

        mockMvc.perform(get("/api/plans"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].planCode").value("RD001"))
                .andExpect(jsonPath("$[0].interestRate").isString())
                .andExpect(jsonPath("$[0].interestRate").value("8.50"))
                .andExpect(jsonPath("$[0].totalAmt").isString())
                .andExpect(jsonPath("$[0].totalAmt").value("60000.00"))
                .andExpect(jsonPath("$[0].returnAmt").isString())
                .andExpect(jsonPath("$[0].returnAmt").value("74500.00"));

        mockMvc.perform(get("/api/plans/RD001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.planCode").value("RD001"))
                .andExpect(jsonPath("$.status").value("Active"));

        mockMvc.perform(get("/api/plans/RD099"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void adminPlanEndpointsEnforce401And403AcrossAllHttpMethods() throws Exception {
        String validCreateBody = objectMapper.writeValueAsString(validPlanPayload(true));
        String validUpdateBody = objectMapper.writeValueAsString(validPlanPayload(false));
        String statusBody = objectMapper.writeValueAsString(Map.of("status", "Inactive"));

        // Unauthenticated -> 401
        mockMvc.perform(get("/api/admin/plans")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/plans/RD001")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/admin/plans").contentType(MediaType.APPLICATION_JSON).content(validCreateBody))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/admin/plans/RD001").contentType(MediaType.APPLICATION_JSON).content(validUpdateBody))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/admin/plans/RD001/status").contentType(MediaType.APPLICATION_JSON).content(statusBody))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/admin/plans/RD001")).andExpect(status().isUnauthorized());

        // Non-admin tokens -> 403
        for (String token : List.of(agentToken, userToken)) {
            mockMvc.perform(get("/api/admin/plans").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/admin/plans")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(validCreateBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/admin/plans/RD001")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(validUpdateBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(patch("/api/admin/plans/RD001/status")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(statusBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/admin/plans/RD001")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void adminPlanEndpointsHandleCrudStatusToggleValidationAndConflicts() throws Exception {
        when(planService.listAdminPlans(null, null, null, null)).thenReturn(List.of(rdPlan, inactivePlan));
        when(planService.getAdminPlan("RD099")).thenReturn(inactivePlan);
        when(planService.createPlan(any(), eq("admin"))).thenReturn(rdPlan);
        when(planService.updatePlan(eq("RD001"), any())).thenReturn(rdPlan);
        when(planService.updatePlanStatus(eq("RD001"), any())).thenReturn(inactivePlan);
        doNothing().when(planService).deletePlan("RD099");
        doThrow(new DataIntegrityViolationException("FK constraint"))
                .when(planService).deletePlan("RD001");

        // Admin GET all (including inactive)
        mockMvc.perform(get("/api/admin/plans").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // Admin GET inactive plan -> 200
        mockMvc.perform(get("/api/admin/plans/RD099").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Inactive"));

        // Create -> 201 with string decimals
        mockMvc.perform(post("/api/admin/plans")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validPlanPayload(true))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.planCode").value("RD001"))
                .andExpect(jsonPath("$.interestRate").isString())
                .andExpect(jsonPath("$.interestRate").value("8.50"));

        // Update -> 200
        mockMvc.perform(put("/api/admin/plans/RD001")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validPlanPayload(false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.planCode").value("RD001"));

        // Status PATCH -> 200
        mockMvc.perform(patch("/api/admin/plans/RD001/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "Inactive"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Inactive"));

        // Delete unreferenced -> 204
        mockMvc.perform(delete("/api/admin/plans/RD099")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Delete referenced -> 409 ProblemDetail
        mockMvc.perform(delete("/api/admin/plans/RD001")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        // Duplicate create -> 409
        when(planService.createPlan(any(), eq("admin")))
                .thenThrow(new ResourceConflictException("Plan code 'RD001' already exists"));
        mockMvc.perform(post("/api/admin/plans")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validPlanPayload(true))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Plan code 'RD001' already exists"));

        // Invalid payload: returnAmt < totalAmt, negative rate, >2 decimals, blank name -> 400 fieldErrors
        mockMvc.perform(post("/api/admin/plans")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("planCode", "RD002"),
                                Map.entry("planName", " "),
                                Map.entry("planType", "RD"),
                                Map.entry("policyPeriod", 0),
                                Map.entry("interestRate", "-1.234"),
                                Map.entry("totalAmt", "100000.00"),
                                Map.entry("returnAmt", "50000.00"),
                                Map.entry("createdDate", "2026-04-01"),
                                Map.entry("details", "abc"),
                                Map.entry("branchCode", "HO001")
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.fieldErrors.planName").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.policyPeriod").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.interestRate").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.returnAmtValid").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.details").isNotEmpty());

        // Invalid planType enum query param -> 400 via MethodArgumentTypeMismatchException
        mockMvc.perform(get("/api/plans?planType=INVALID"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    private Map<String, Object> validPlanPayload(boolean includeCode) {
        if (includeCode) {
            return Map.ofEntries(
                    Map.entry("planCode", "RD001"),
                    Map.entry("planName", "Secure Future Recurring Deposit"),
                    Map.entry("planType", "RD"),
                    Map.entry("policyPeriod", 5),
                    Map.entry("interestRate", "8.50"),
                    Map.entry("totalAmt", "60000.00"),
                    Map.entry("returnAmt", "74500.00"),
                    Map.entry("createdDate", "2026-04-01"),
                    Map.entry("details", "Disciplined 5-year recurring deposit plan."),
                    Map.entry("branchCode", "HO001"),
                    Map.entry("status", "Active")
            );
        }
        return Map.ofEntries(
                Map.entry("planName", "Secure Future Recurring Deposit"),
                Map.entry("planType", "RD"),
                Map.entry("policyPeriod", 5),
                Map.entry("interestRate", "8.50"),
                Map.entry("totalAmt", "60000.00"),
                Map.entry("returnAmt", "74500.00"),
                Map.entry("createdDate", "2026-04-01"),
                Map.entry("details", "Disciplined 5-year recurring deposit plan."),
                Map.entry("branchCode", "HO001"),
                Map.entry("status", "Active")
        );
    }
}
