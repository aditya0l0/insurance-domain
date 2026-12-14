package com.reallife.insurance.controller;

import com.reallife.insurance.dto.ChangePasswordRequest;
import com.reallife.insurance.dto.LoginRequest;
import com.reallife.insurance.dto.LoginResponse;
import com.reallife.insurance.dto.MessageResponse;
import com.reallife.insurance.dto.RecoverPasswordRequest;
import com.reallife.insurance.dto.SecurityQuestionResponse;
import com.reallife.insurance.dto.UserSummaryResponse;
import com.reallife.insurance.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/security-questions")
    public ResponseEntity<List<SecurityQuestionResponse>> listSecurityQuestions() {
        return ResponseEntity.ok(authService.listSecurityQuestions());
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @GetMapping("/me")
    public ResponseEntity<UserSummaryResponse> getCurrentUser(Authentication authentication) {
        return ResponseEntity.ok(authService.getCurrentUser(authentication.getName()));
    }

    @PostMapping("/change-password")
    public ResponseEntity<MessageResponse> changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest request) {
        return ResponseEntity.ok(authService.changePassword(authentication.getName(), request));
    }

    @PostMapping("/recover-password")
    public ResponseEntity<MessageResponse> recoverPassword(@Valid @RequestBody RecoverPasswordRequest request) {
        return ResponseEntity.ok(authService.recoverPassword(request));
    }
}
