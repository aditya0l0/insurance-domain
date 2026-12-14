package com.reallife.insurance.service;

import com.reallife.insurance.dto.ChangePasswordRequest;
import com.reallife.insurance.dto.LoginRequest;
import com.reallife.insurance.dto.LoginResponse;
import com.reallife.insurance.dto.MessageResponse;
import com.reallife.insurance.dto.RecoverPasswordRequest;
import com.reallife.insurance.dto.SecurityQuestionResponse;
import com.reallife.insurance.dto.UserSummaryResponse;
import com.reallife.insurance.entity.UserLogin;
import com.reallife.insurance.exception.AccountInactiveException;
import com.reallife.insurance.exception.InvalidCredentialsException;
import com.reallife.insurance.exception.InvalidPasswordException;
import com.reallife.insurance.exception.InvalidRecoveryAnswerException;
import com.reallife.insurance.repository.SecurityQuestionRepository;
import com.reallife.insurance.repository.UserLoginRepository;
import com.reallife.insurance.security.AuthenticatedUser;
import com.reallife.insurance.security.JwtTokenService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class AuthService {

    private static final String TOKEN_TYPE_BEARER = "Bearer";
    private static final String INVALID_CREDENTIALS_MSG = "Invalid username or password";
    private static final String ACCOUNT_INACTIVE_MSG = "Account is deactivated. Please contact an administrator.";
    private static final String INVALID_RECOVERY_MSG = "Invalid username, security question, or recovery answer";

    private final UserLoginRepository userLoginRepository;
    private final SecurityQuestionRepository securityQuestionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;

    public AuthService(
            UserLoginRepository userLoginRepository,
            SecurityQuestionRepository securityQuestionRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService) {
        this.userLoginRepository = userLoginRepository;
        this.securityQuestionRepository = securityQuestionRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String username = request.username().trim();
        UserLogin user = userLoginRepository.findByUsernameWithRoles(username)
                .orElseThrow(() -> new InvalidCredentialsException(INVALID_CREDENTIALS_MSG));

        if (!user.isActive()) {
            throw new AccountInactiveException(ACCOUNT_INACTIVE_MSG);
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException(INVALID_CREDENTIALS_MSG);
        }

        AuthenticatedUser authenticatedUser = AuthenticatedUser.from(user);
        JwtTokenService.GeneratedToken generated = jwtTokenService.generateToken(authenticatedUser);

        return new LoginResponse(
                generated.token(),
                TOKEN_TYPE_BEARER,
                generated.expiresAt(),
                toUserSummary(authenticatedUser)
        );
    }

    @Transactional(readOnly = true)
    public UserSummaryResponse getCurrentUser(String username) {
        UserLogin user = userLoginRepository.findByUsernameWithRoles(username)
                .orElseThrow(() -> new InvalidCredentialsException("Authenticated user not found"));

        if (!user.isActive()) {
            throw new AccountInactiveException(ACCOUNT_INACTIVE_MSG);
        }

        return toUserSummary(AuthenticatedUser.from(user));
    }

    @Transactional
    public MessageResponse changePassword(String username, ChangePasswordRequest request) {
        UserLogin user = userLoginRepository.findByUsername(username)
                .orElseThrow(() -> new InvalidCredentialsException("Authenticated user not found"));

        if (!user.isActive()) {
            throw new AccountInactiveException(ACCOUNT_INACTIVE_MSG);
        }

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new InvalidPasswordException("Current password is incorrect");
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new InvalidPasswordException("New password must be different from the current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userLoginRepository.save(user);

        return new MessageResponse("Password updated successfully");
    }

    @Transactional
    public MessageResponse recoverPassword(RecoverPasswordRequest request) {
        String username = request.username().trim();
        String questId = request.questId().trim();
        String normalizedAnswer = normalizeSecurityAnswer(request.securityAnswer());

        UserLogin user = userLoginRepository.findByUsernameWithRoles(username)
                .orElseThrow(() -> new InvalidRecoveryAnswerException(INVALID_RECOVERY_MSG));

        if (!user.isActive()
                || user.getSecurityQuestion() == null
                || !user.getSecurityQuestion().getQuestId().equals(questId)
                || !passwordEncoder.matches(normalizedAnswer, user.getAnswerHash())) {
            throw new InvalidRecoveryAnswerException(INVALID_RECOVERY_MSG);
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userLoginRepository.save(user);

        return new MessageResponse("Password has been reset successfully. You may now sign in.");
    }

    @Transactional(readOnly = true)
    public List<SecurityQuestionResponse> listSecurityQuestions() {
        return securityQuestionRepository.findAllByOrderByQuestIdAsc().stream()
                .map(q -> new SecurityQuestionResponse(q.getQuestId(), q.getQuestion()))
                .toList();
    }

    public static String normalizeSecurityAnswer(String answer) {
        return answer == null ? "" : answer.trim().toLowerCase(Locale.ROOT);
    }

    private UserSummaryResponse toUserSummary(AuthenticatedUser user) {
        return new UserSummaryResponse(
                user.getUserId(),
                user.getUsername(),
                user.getRoles(),
                user.getPrimaryRole(),
                user.isEnabled()
        );
    }
}
