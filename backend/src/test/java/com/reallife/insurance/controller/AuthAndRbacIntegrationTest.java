package com.reallife.insurance.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.reallife.insurance.config.CorsConfig;
import com.reallife.insurance.entity.RoleMaster;
import com.reallife.insurance.entity.SecurityQuestion;
import com.reallife.insurance.entity.UserLogin;
import com.reallife.insurance.exception.GlobalExceptionHandler;
import com.reallife.insurance.repository.SecurityQuestionRepository;
import com.reallife.insurance.repository.UserLoginRepository;
import com.reallife.insurance.security.CustomUserDetailsService;
import com.reallife.insurance.security.JwtAuthenticationFilter;
import com.reallife.insurance.security.JwtProperties;
import com.reallife.insurance.security.JwtTokenService;
import com.reallife.insurance.security.RestAccessDeniedHandler;
import com.reallife.insurance.security.RestAuthenticationEntryPoint;
import com.reallife.insurance.security.SecurityConfig;
import com.reallife.insurance.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {AuthController.class, PortalOverviewController.class})
@Import({
        CorsConfig.class,
        SecurityConfig.class,
        JwtTokenService.class,
        JwtAuthenticationFilter.class,
        CustomUserDetailsService.class,
        RestAuthenticationEntryPoint.class,
        RestAccessDeniedHandler.class,
        GlobalExceptionHandler.class,
        AuthService.class
})
@ActiveProfiles("test")
class AuthAndRbacIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtProperties jwtProperties;

    @MockitoBean
    private UserLoginRepository userLoginRepository;

    @MockitoBean
    private SecurityQuestionRepository securityQuestionRepository;

    private UserLogin adminUser;
    private UserLogin agentUser;
    private UserLogin policyholderUser;
    private UserLogin inactiveUser;

    @BeforeEach
    void setUpUsers() {
        adminUser = buildUser(1L, "admin", "Admin@123", "Q001", "springfield", true, "ROLE_ADMIN");
        agentUser = buildUser(2L, "agent001", "Agent@123", "Q004", "mumbai", true, "ROLE_AGENT");
        policyholderUser = buildUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        inactiveUser = buildUser(4L, "inactive01", "User@123", "Q001", "springfield", false, "ROLE_USER");

        when(userLoginRepository.findByUsernameWithRoles("admin")).thenReturn(Optional.of(adminUser));
        when(userLoginRepository.findByUsernameWithRoles("agent001")).thenReturn(Optional.of(agentUser));
        when(userLoginRepository.findByUsernameWithRoles("user001")).thenReturn(Optional.of(policyholderUser));
        when(userLoginRepository.findByUsernameWithRoles("inactive01")).thenReturn(Optional.of(inactiveUser));
        when(userLoginRepository.findByUsername("user001")).thenReturn(Optional.of(policyholderUser));
        when(userLoginRepository.save(any(UserLogin.class))).thenAnswer(inv -> inv.getArgument(0));

        when(securityQuestionRepository.findAllByOrderByQuestIdAsc()).thenReturn(List.of(
                new SecurityQuestion("Q001", "What is the name of your first school?"),
                new SecurityQuestion("Q003", "What was the name of your first pet?"),
                new SecurityQuestion("Q004", "In which city were you born?")
        ));
    }

    private UserLogin buildUser(
            Long id,
            String username,
            String rawPassword,
            String questId,
            String rawAnswer,
            boolean active,
            String roleName) {
        SecurityQuestion question = new SecurityQuestion(questId, "Question " + questId);
        UserLogin user = new UserLogin(
                username,
                passwordEncoder.encode(rawPassword),
                null,
                question,
                passwordEncoder.encode(AuthService.normalizeSecurityAnswer(rawAnswer)),
                active
        );
        ReflectionTestUtils.setField(user, "userId", id);
        user.getRoles().add(new RoleMaster(user, null, roleName, LocalDate.of(2026, 12, 14), "SYSTEM"));
        return user;
    }

    private String loginAndExtractToken(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username,
                                "password", password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andReturn();

        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        return body.get("token").asText();
    }

    @Test
    void securityQuestionsEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/auth/security-questions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].questId").value("Q001"))
                .andExpect(jsonPath("$.length()").value(3));
    }

    @Test
    void loginHandlesValidCredentialsValidationErrorsBadPasswordAndInactiveAccount() throws Exception {
        // Valid credentials
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "admin",
                                "password", "Admin@123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("admin"))
                .andExpect(jsonPath("$.user.primaryRole").value("ROLE_ADMIN"));

        // Blank fields -> 400 RFC-7807 with fieldErrors
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "",
                                "password", ""))))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.username").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.password").isNotEmpty());

        // Bad password -> 401 ProblemDetail
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "admin",
                                "password", "WrongPass"))))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401));

        // Inactive account -> 401 ProblemDetail
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "inactive01",
                                "password", "User@123"))))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.detail").value("Account is deactivated. Please contact an administrator."));
    }

    @Test
    void authMeRequiresValidActiveJwtAndRejectsMissingMalformedExpiredOrDeactivatedToken() throws Exception {
        String userToken = loginAndExtractToken("user001", "User@123");

        // Valid JWT -> 200
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("user001"))
                .andExpect(jsonPath("$.primaryRole").value("ROLE_USER"))
                .andExpect(jsonPath("$.active").value(true));

        // Missing JWT -> 401
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        // Malformed JWT -> 401
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.value"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        // Expired JWT -> 401
        JwtProperties shortProps = new JwtProperties();
        shortProps.setSecret(jwtProperties.getSecret());
        shortProps.setExpirationMs(1_000L);
        JwtTokenService pastIssuer = new JwtTokenService(
                shortProps,
                Clock.fixed(Instant.parse("2020-01-01T00:00:00Z"), ZoneOffset.UTC));
        String expiredToken = pastIssuer.generateToken(3L, "user001", List.of("ROLE_USER")).token();

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        // User deactivated after JWT issuance -> 401
        policyholderUser.setActive(false);
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("User account is deactivated"));
    }

    @Test
    void changePasswordAndRecoverPasswordEnforceValidationAndAuth() throws Exception {
        // Unauthenticated change-password -> 401
        mockMvc.perform(post("/api/auth/change-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "User@123",
                                "newPassword", "NewSecure@123"))))
                .andExpect(status().isUnauthorized());

        String userToken = loginAndExtractToken("user001", "User@123");

        // Weak new password -> 400
        mockMvc.perform(post("/api/auth/change-password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "User@123",
                                "newPassword", "short"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").isNotEmpty());

        // Wrong current password -> 400 ProblemDetail
        mockMvc.perform(post("/api/auth/change-password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "WrongOld@123",
                                "newPassword", "NewSecure@123"))))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        // Valid change password -> 200
        mockMvc.perform(post("/api/auth/change-password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "User@123",
                                "newPassword", "NewSecure@123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Password updated successfully"));

        // Recover password wrong answer -> 401
        mockMvc.perform(post("/api/auth/recover-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "user001",
                                "questId", "Q003",
                                "securityAnswer", "wrong",
                                "newPassword", "Recovered@456"))))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        // Recover password valid -> 200
        mockMvc.perform(post("/api/auth/recover-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "user001",
                                "questId", "Q003",
                                "securityAnswer", "Bruno",
                                "newPassword", "Recovered@456"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void fullRbacMatrixAcrossAdminAgentAndUserOverviewEndpoints() throws Exception {
        String adminToken = loginAndExtractToken("admin", "Admin@123");
        String agentToken = loginAndExtractToken("agent001", "Agent@123");
        String userToken = loginAndExtractToken("user001", "User@123");

        // Unauthenticated -> 401 across all 3 portals
        for (String path : List.of("/api/admin/overview", "/api/agent/overview", "/api/user/overview")) {
            mockMvc.perform(get(path))
                    .andExpect(status().isUnauthorized())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.status").value(401));
        }

        // ROLE_ADMIN -> 200 admin, 403 agent & user
        mockMvc.perform(get("/api/admin/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_ADMIN"))
                .andExpect(jsonPath("$.username").value("admin"));
        mockMvc.perform(get("/api/agent/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
        mockMvc.perform(get("/api/user/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));

        // ROLE_AGENT -> 200 agent, 403 admin & user
        mockMvc.perform(get("/api/agent/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_AGENT"))
                .andExpect(jsonPath("$.username").value("agent001"));
        mockMvc.perform(get("/api/admin/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
        mockMvc.perform(get("/api/user/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));

        // ROLE_USER -> 200 user, 403 admin & agent
        mockMvc.perform(get("/api/user/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_USER"))
                .andExpect(jsonPath("$.username").value("user001"));
        mockMvc.perform(get("/api/admin/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
        mockMvc.perform(get("/api/agent/overview").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
    }
}
