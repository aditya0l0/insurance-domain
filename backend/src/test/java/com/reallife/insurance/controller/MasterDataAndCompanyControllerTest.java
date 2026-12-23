package com.reallife.insurance.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.reallife.insurance.config.CorsConfig;
import com.reallife.insurance.dto.BranchResponse;
import com.reallife.insurance.dto.CompanyInfoResponse;
import com.reallife.insurance.dto.TdsResponse;
import com.reallife.insurance.dto.WingResponse;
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
import com.reallife.insurance.service.BranchService;
import com.reallife.insurance.service.CompanyInfoService;
import com.reallife.insurance.service.TdsService;
import com.reallife.insurance.service.WingService;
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

@WebMvcTest(controllers = {
        AdminBranchController.class,
        AdminWingController.class,
        AdminTdsController.class,
        CompanyInfoController.class
})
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
class MasterDataAndCompanyControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenService jwtTokenService;

    @MockitoBean
    private UserLoginRepository userLoginRepository;

    @MockitoBean
    private BranchService branchService;

    @MockitoBean
    private WingService wingService;

    @MockitoBean
    private TdsService tdsService;

    @MockitoBean
    private CompanyInfoService companyInfoService;

    private String adminToken;
    private String agentToken;
    private String userToken;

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
    }

    private UserLogin buildUser(Long id, String username, String roleName) {
        SecurityQuestion q = new SecurityQuestion("Q001", "Question");
        UserLogin user = new UserLogin(username, "hash", null, q, "ans", true);
        ReflectionTestUtils.setField(user, "userId", id);
        user.getRoles().add(new RoleMaster(user, null, roleName, LocalDate.of(2026, 12, 15), "SYSTEM"));
        return user;
    }

    @Test
    void getCompanyInfoIsPublicWithoutJwt() throws Exception {
        CompanyInfoResponse seeded = new CompanyInfoResponse(
                (byte) 1,
                "Real Life Creators India Limited",
                "RL",
                "Trusted Insurance & Investment Solutions Across India",
                "4th Floor, Corporate Arcade, Nariman Point",
                "Mumbai",
                "Maharashtra",
                "400021",
                "+91-22-40012200",
                "support@reallifecreators.in",
                "https://www.reallifecreators.in",
                "U66010MH2012PLC234567",
                "AABCR1234F",
                "© 2026 Real Life Creators India Limited. All rights reserved.",
                Instant.parse("2026-12-15T05:00:00Z")
        );
        when(companyInfoService.getCompanyInfo()).thenReturn(seeded);

        mockMvc.perform(get("/api/company"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Real Life Creators India Limited"))
                .andExpect(jsonPath("$.shortName").value("RL"));
    }

    @Test
    void adminMasterEndpointsEnforce401And403AcrossGetPostPutDelete() throws Exception {
        List<String> adminGetPaths = List.of("/api/admin/branches", "/api/admin/wings", "/api/admin/tds");

        for (String path : adminGetPaths) {
            mockMvc.perform(get(path))
                    .andExpect(status().isUnauthorized())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

            mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken))
                    .andExpect(status().isForbidden())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

            mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                    .andExpect(status().isForbidden())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
        }

        String branchBody = objectMapper.writeValueAsString(Map.of(
                "branchCode", "BR099", "branchName", "Nagpur", "enterDate", "2026-01-15",
                "address", "Civil Lines", "city", "Nagpur", "contact", "07122554400"
        ));
        String wingBody = objectMapper.writeValueAsString(Map.of("branchCode", "HO001", "wing", "C"));
        String tdsBody = objectMapper.writeValueAsString(Map.of(
                "tdsId", "TDS009", "tdsLimit", "15000.00", "tdsPercent", "5.00",
                "transDate", "2026-04-01", "description", "Test TDS"
        ));

        // POST / PUT / DELETE RBAC checks
        for (String token : List.of(agentToken, userToken)) {
            mockMvc.perform(post("/api/admin/branches").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(branchBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/admin/branches/BR099").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(branchBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/admin/branches/BR099").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());

            mockMvc.perform(post("/api/admin/wings").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(wingBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/admin/wings/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(wingBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/admin/wings/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());

            mockMvc.perform(post("/api/admin/tds").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(tdsBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/admin/tds/TDS009").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(tdsBody))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/admin/tds/TDS009").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
        }

        String validCompanyPayload = objectMapper.writeValueAsString(Map.ofEntries(
                Map.entry("companyName", "Real Life Creators India Limited"),
                Map.entry("shortName", "RL"),
                Map.entry("tagline", "Trusted Solutions"),
                Map.entry("headOfficeAddress", "Nariman Point"),
                Map.entry("city", "Mumbai"),
                Map.entry("state", "Maharashtra"),
                Map.entry("pincode", "400021"),
                Map.entry("contactPhone", "+91-22-40012200"),
                Map.entry("contactEmail", "support@reallifecreators.in"),
                Map.entry("footerText", "Footer")
        ));

        mockMvc.perform(put("/api/admin/company").contentType(MediaType.APPLICATION_JSON).content(validCompanyPayload))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/admin/company").header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken)
                        .contentType(MediaType.APPLICATION_JSON).content(validCompanyPayload))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/company").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON).content(validCompanyPayload))
                .andExpect(status().isForbidden());
    }

    @Test
    void branchEndpointsHandleCrudUpdateValidationConflictAndNotFound() throws Exception {
        BranchResponse branch = new BranchResponse(
                "BR099", "Nagpur Branch", LocalDate.of(2026, 1, 15),
                "Civil Lines", "Nagpur", "07122554400",
                Instant.now(), Instant.now());

        when(branchService.listBranches(null)).thenReturn(List.of(branch));
        when(branchService.createBranch(any())).thenReturn(branch);
        when(branchService.updateBranch(eq("BR099"), any())).thenReturn(branch);
        doNothing().when(branchService).deleteBranch("BR099");
        doThrow(new ResourceConflictException("Cannot delete branch 'HO001' because wings are assigned to it."))
                .when(branchService).deleteBranch("HO001");
        when(branchService.getBranch("NOPE")).thenThrow(new ResourceNotFoundException("Branch 'NOPE' not found"));

        mockMvc.perform(get("/api/admin/branches").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].branchCode").value("BR099"));

        // Create -> 201
        mockMvc.perform(post("/api/admin/branches")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "branchCode", "BR099",
                                "branchName", "Nagpur Branch",
                                "enterDate", "2026-01-15",
                                "address", "Civil Lines",
                                "city", "Nagpur",
                                "contact", "07122554400"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.branchCode").value("BR099"));

        // Update -> 200
        mockMvc.perform(put("/api/admin/branches/BR099")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "branchName", "Nagpur Branch",
                                "enterDate", "2026-01-15",
                                "address", "Civil Lines",
                                "city", "Nagpur",
                                "contact", "07122554400"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.branchCode").value("BR099"));

        // Digitless phone ("-------") & invalid code -> 400 with fieldErrors
        mockMvc.perform(post("/api/admin/branches")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "branchCode", "!",
                                "branchName", "",
                                "address", "",
                                "city", "",
                                "contact", "-------"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.fieldErrors.branchCode").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.contact").isNotEmpty());

        // Delete with FK conflict -> 409
        mockMvc.perform(delete("/api/admin/branches/HO001")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        // Delete clean -> 204
        mockMvc.perform(delete("/api/admin/branches/BR099")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Not found -> 404
        mockMvc.perform(get("/api/admin/branches/NOPE")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void wingTdsAndCompanyAdminEndpointsCoverFullCrudStringDecimalsAndStrictValidation() throws Exception {
        WingResponse wing = new WingResponse(1L, "A", "HO001", "Head Office - Mumbai", Instant.now(), Instant.now());
        when(wingService.listWings(null)).thenReturn(List.of(wing));
        when(wingService.getWing(1L)).thenReturn(wing);
        when(wingService.createWing(any())).thenReturn(wing);
        when(wingService.updateWing(eq(1L), any())).thenReturn(wing);
        doNothing().when(wingService).deleteWing(1L);

        mockMvc.perform(get("/api/admin/wings").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].wingId").value(1));

        mockMvc.perform(get("/api/admin/wings/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.wing").value("A"));

        mockMvc.perform(post("/api/admin/wings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("branchCode", "HO001", "wing", "A"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.wing").value("A"));

        mockMvc.perform(put("/api/admin/wings/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("branchCode", "HO001", "wing", "A"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.wing").value("A"));

        mockMvc.perform(delete("/api/admin/wings/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        TdsResponse tds = new TdsResponse(
                "TDS001", new BigDecimal("15000.00"), new BigDecimal("5.00"),
                LocalDate.of(2026, 4, 1), "Standard TDS", Instant.now(), Instant.now());
        when(tdsService.listTdsSlabs()).thenReturn(List.of(tds));
        when(tdsService.getTdsSlab("TDS001")).thenReturn(tds);
        when(tdsService.createTdsSlab(any())).thenReturn(tds);
        when(tdsService.updateTdsSlab(eq("TDS001"), any())).thenReturn(tds);
        doNothing().when(tdsService).deleteTdsSlab("TDS001");

        // Verify TdsResponse serializes BigDecimal fields as JSON strings
        mockMvc.perform(get("/api/admin/tds").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].tdsLimit").isString())
                .andExpect(jsonPath("$[0].tdsLimit").value("15000.00"))
                .andExpect(jsonPath("$[0].tdsPercent").isString())
                .andExpect(jsonPath("$[0].tdsPercent").value("5.00"));

        mockMvc.perform(get("/api/admin/tds/TDS001").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tdsLimit").isString())
                .andExpect(jsonPath("$.tdsLimit").value("15000.00"));

        // Invalid TDS (>2 decimals and >=100%) -> 400 ProblemDetail with fieldErrors
        mockMvc.perform(post("/api/admin/tds")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tdsId", "TDS001",
                                "tdsLimit", -5.123,
                                "tdsPercent", 105.00,
                                "transDate", "2026-04-01",
                                "description", "Invalid slab"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.fieldErrors.tdsLimit").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.tdsPercent").isNotEmpty());

        // Valid TDS create, update, delete
        mockMvc.perform(post("/api/admin/tds")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tdsId", "TDS001",
                                "tdsLimit", "15000.00",
                                "tdsPercent", "5.00",
                                "transDate", "2026-04-01",
                                "description", "Standard TDS"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tdsLimit").isString())
                .andExpect(jsonPath("$.tdsLimit").value("15000.00"));

        mockMvc.perform(put("/api/admin/tds/TDS001")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tdsLimit", "15000.00",
                                "tdsPercent", "5.00",
                                "transDate", "2026-04-01",
                                "description", "Standard TDS"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tdsId").value("TDS001"));

        mockMvc.perform(delete("/api/admin/tds/TDS001")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Invalid Company: javascript: URL, invalid PAN, invalid CIN, digitless phone, domainless email -> 400
        mockMvc.perform(put("/api/admin/company")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("companyName", "RLC"),
                                Map.entry("shortName", "RL"),
                                Map.entry("tagline", "Tag"),
                                Map.entry("headOfficeAddress", "Addr"),
                                Map.entry("city", "Mumbai"),
                                Map.entry("state", "MH"),
                                Map.entry("pincode", "123"),
                                Map.entry("contactPhone", "-------"),
                                Map.entry("contactEmail", "admin@localhost"),
                                Map.entry("websiteUrl", "javascript:alert(1)"),
                                Map.entry("cinNumber", "BAD-CIN"),
                                Map.entry("panNumber", "INVALIDPAN"),
                                Map.entry("footerText", "Footer")
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.pincode").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.contactPhone").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.contactEmail").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.websiteUrl").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.cinNumber").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.panNumber").isNotEmpty());

        // Valid Company update -> 200
        CompanyInfoResponse updatedCompany = new CompanyInfoResponse(
                (byte) 1, "Updated Corp", "UC", "New Tagline", "Addr", "Mumbai", "Maharashtra",
                "400021", "+91-22-40012200", "info@updated.in", "https://updated.in",
                "U66010MH2012PLC234567", "AABCR1234F", "Footer", Instant.now());
        when(companyInfoService.updateCompanyInfo(any())).thenReturn(updatedCompany);

        mockMvc.perform(put("/api/admin/company")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("companyName", "Updated Corp"),
                                Map.entry("shortName", "UC"),
                                Map.entry("tagline", "New Tagline"),
                                Map.entry("headOfficeAddress", "Addr"),
                                Map.entry("city", "Mumbai"),
                                Map.entry("state", "Maharashtra"),
                                Map.entry("pincode", "400021"),
                                Map.entry("contactPhone", "+91-22-40012200"),
                                Map.entry("contactEmail", "info@updated.in"),
                                Map.entry("websiteUrl", "https://updated.in"),
                                Map.entry("cinNumber", "u66010mh2012plc234567"),
                                Map.entry("panNumber", "aabcr1234f"),
                                Map.entry("footerText", "Footer")
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Updated Corp"))
                .andExpect(jsonPath("$.shortName").value("UC"));
    }

    @Test
    void globalExceptionHandlerReturnsProperRfc7807StatusesForClientErrorsAndDataIntegrity() throws Exception {
        // Type mismatch (Long wingId = "abc") -> 400 (not 500)
        mockMvc.perform(get("/api/admin/wings/abc")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));

        // Malformed JSON -> 400
        mockMvc.perform(post("/api/admin/branches")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid json"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));

        // Unsupported HTTP method -> 405
        mockMvc.perform(patch("/api/admin/branches")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(405));

        // Unsupported media type -> 415
        mockMvc.perform(post("/api/admin/branches")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("plain text"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(415));

        // DataIntegrityViolationException -> 409
        doThrow(new DataIntegrityViolationException("Duplicate key")).when(tdsService).deleteTdsSlab("TDS001");
        mockMvc.perform(delete("/api/admin/tds/TDS001")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));
    }
}
