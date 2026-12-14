package com.reallife.insurance.service;

import com.reallife.insurance.dto.ChangePasswordRequest;
import com.reallife.insurance.dto.LoginRequest;
import com.reallife.insurance.dto.LoginResponse;
import com.reallife.insurance.dto.MessageResponse;
import com.reallife.insurance.dto.RecoverPasswordRequest;
import com.reallife.insurance.dto.SecurityQuestionResponse;
import com.reallife.insurance.dto.UserSummaryResponse;
import com.reallife.insurance.entity.RoleMaster;
import com.reallife.insurance.entity.SecurityQuestion;
import com.reallife.insurance.entity.UserLogin;
import com.reallife.insurance.exception.AccountInactiveException;
import com.reallife.insurance.exception.InvalidCredentialsException;
import com.reallife.insurance.exception.InvalidPasswordException;
import com.reallife.insurance.exception.InvalidRecoveryAnswerException;
import com.reallife.insurance.repository.SecurityQuestionRepository;
import com.reallife.insurance.repository.UserLoginRepository;
import com.reallife.insurance.security.JwtProperties;
import com.reallife.insurance.security.JwtTokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserLoginRepository userLoginRepository;

    @Mock
    private SecurityQuestionRepository securityQuestionRepository;

    private PasswordEncoder passwordEncoder;
    private JwtTokenService jwtTokenService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        JwtProperties properties = new JwtProperties();
        properties.setSecret("service-test-real-life-insurance-portal-jwt-signing-secret-256bit");
        properties.setExpirationMs(3_600_000L);
        jwtTokenService = new JwtTokenService(properties);
        authService = new AuthService(
                userLoginRepository,
                securityQuestionRepository,
                passwordEncoder,
                jwtTokenService
        );
    }

    private UserLogin createUser(Long id, String username, String rawPassword, String questId, String rawAnswer, boolean active, String roleName) {
        SecurityQuestion question = new SecurityQuestion(questId, "Test question?");
        UserLogin user = new UserLogin(
                username,
                passwordEncoder.encode(rawPassword),
                null,
                question,
                passwordEncoder.encode(AuthService.normalizeSecurityAnswer(rawAnswer)),
                active
        );
        ReflectionTestUtils.setField(user, "userId", id);
        RoleMaster role = new RoleMaster(user, null, roleName, LocalDate.of(2026, 12, 14), "SYSTEM");
        user.getRoles().add(role);
        return user;
    }

    @Test
    void loginReturnsJwtAndUserSummaryForActiveUserWithValidPassword() {
        UserLogin admin = createUser(1L, "admin", "Admin@123", "Q001", "springfield", true, "ROLE_ADMIN");
        when(userLoginRepository.findByUsernameWithRoles("admin")).thenReturn(Optional.of(admin));

        LoginResponse response = authService.login(new LoginRequest("admin", "Admin@123"));

        assertThat(response.token()).isNotBlank();
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.expiresAt()).isNotNull();
        assertThat(response.user().userId()).isEqualTo(1L);
        assertThat(response.user().username()).isEqualTo("admin");
        assertThat(response.user().roles()).containsExactly("ROLE_ADMIN");
        assertThat(response.user().primaryRole()).isEqualTo("ROLE_ADMIN");
        assertThat(response.user().active()).isTrue();
    }

    @Test
    void loginRejectsWrongPassword() {
        UserLogin admin = createUser(1L, "admin", "Admin@123", "Q001", "springfield", true, "ROLE_ADMIN");
        when(userLoginRepository.findByUsernameWithRoles("admin")).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> authService.login(new LoginRequest("admin", "WrongPassword")))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessage("Invalid username or password");
    }

    @Test
    void loginRejectsUnknownUsername() {
        when(userLoginRepository.findByUsernameWithRoles("ghost")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(new LoginRequest("ghost", "Admin@123")))
                .isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void loginRejectsDeactivatedAccount() {
        UserLogin inactive = createUser(2L, "agent001", "Agent@123", "Q004", "mumbai", false, "ROLE_AGENT");
        when(userLoginRepository.findByUsernameWithRoles("agent001")).thenReturn(Optional.of(inactive));

        assertThatThrownBy(() -> authService.login(new LoginRequest("agent001", "Agent@123")))
                .isInstanceOf(AccountInactiveException.class)
                .hasMessageContaining("deactivated");
    }

    @Test
    void getCurrentUserReturnsLiveUserSummary() {
        UserLogin user = createUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        when(userLoginRepository.findByUsernameWithRoles("user001")).thenReturn(Optional.of(user));

        UserSummaryResponse summary = authService.getCurrentUser("user001");
        assertThat(summary.username()).isEqualTo("user001");
        assertThat(summary.primaryRole()).isEqualTo("ROLE_USER");
        assertThat(summary.active()).isTrue();
    }

    @Test
    void changePasswordVerifiesCurrentPasswordAndPersistsNewBcryptHash() {
        UserLogin user = createUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        String oldHash = user.getPasswordHash();
        when(userLoginRepository.findByUsername("user001")).thenReturn(Optional.of(user));
        when(userLoginRepository.save(any(UserLogin.class))).thenAnswer(inv -> inv.getArgument(0));

        MessageResponse response = authService.changePassword(
                "user001",
                new ChangePasswordRequest("User@123", "NewPass@456")
        );

        assertThat(response.message()).containsIgnoringCase("updated");
        assertThat(user.getPasswordHash()).isNotEqualTo(oldHash);
        assertThat(passwordEncoder.matches("NewPass@456", user.getPasswordHash())).isTrue();
        verify(userLoginRepository).save(user);
    }

    @Test
    void changePasswordRejectsIncorrectCurrentPassword() {
        UserLogin user = createUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        when(userLoginRepository.findByUsername("user001")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.changePassword(
                "user001",
                new ChangePasswordRequest("Wrong@123", "NewPass@456")))
                .isInstanceOf(InvalidPasswordException.class)
                .hasMessageContaining("Current password is incorrect");

        verify(userLoginRepository, never()).save(any());
    }

    @Test
    void changePasswordRejectsIdenticalNewPassword() {
        UserLogin user = createUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        when(userLoginRepository.findByUsername("user001")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.changePassword(
                "user001",
                new ChangePasswordRequest("User@123", "User@123")))
                .isInstanceOf(InvalidPasswordException.class)
                .hasMessageContaining("different");

        verify(userLoginRepository, never()).save(any());
    }

    @Test
    void recoverPasswordNormalizesAnswerAndUpdatesHash() {
        UserLogin user = createUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        when(userLoginRepository.findByUsernameWithRoles("user001")).thenReturn(Optional.of(user));
        when(userLoginRepository.save(any(UserLogin.class))).thenAnswer(inv -> inv.getArgument(0));

        MessageResponse response = authService.recoverPassword(
                new RecoverPasswordRequest("user001", "Q003", "  BRUNO  ", "Recovered@789")
        );

        assertThat(response.message()).containsIgnoringCase("reset");
        assertThat(passwordEncoder.matches("Recovered@789", user.getPasswordHash())).isTrue();
        verify(userLoginRepository).save(user);
    }

    @Test
    void recoverPasswordRejectsWrongAnswerWrongQuestionOrInactiveUser() {
        UserLogin activeUser = createUser(3L, "user001", "User@123", "Q003", "bruno", true, "ROLE_USER");
        when(userLoginRepository.findByUsernameWithRoles("user001")).thenReturn(Optional.of(activeUser));

        assertThatThrownBy(() -> authService.recoverPassword(
                new RecoverPasswordRequest("user001", "Q003", "wrong-pet", "Recovered@789")))
                .isInstanceOf(InvalidRecoveryAnswerException.class);

        assertThatThrownBy(() -> authService.recoverPassword(
                new RecoverPasswordRequest("user001", "Q001", "bruno", "Recovered@789")))
                .isInstanceOf(InvalidRecoveryAnswerException.class);

        UserLogin inactiveUser = createUser(4L, "disabled01", "User@123", "Q003", "bruno", false, "ROLE_USER");
        when(userLoginRepository.findByUsernameWithRoles("disabled01")).thenReturn(Optional.of(inactiveUser));

        assertThatThrownBy(() -> authService.recoverPassword(
                new RecoverPasswordRequest("disabled01", "Q003", "bruno", "Recovered@789")))
                .isInstanceOf(InvalidRecoveryAnswerException.class);

        verify(userLoginRepository, never()).save(any());
    }

    @Test
    void listSecurityQuestionsMapsEntitiesInOrder() {
        when(securityQuestionRepository.findAllByOrderByQuestIdAsc()).thenReturn(List.of(
                new SecurityQuestion("Q001", "First school?"),
                new SecurityQuestion("Q002", "Mother's maiden name?")
        ));

        List<SecurityQuestionResponse> result = authService.listSecurityQuestions();
        assertThat(result).containsExactly(
                new SecurityQuestionResponse("Q001", "First school?"),
                new SecurityQuestionResponse("Q002", "Mother's maiden name?")
        );
    }
}
