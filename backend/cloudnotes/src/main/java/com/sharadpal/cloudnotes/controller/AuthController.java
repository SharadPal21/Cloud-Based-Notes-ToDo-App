
package com.sharadpal.cloudnotes.controller;

import com.sharadpal.cloudnotes.dto.AuthResponse;
import com.sharadpal.cloudnotes.dto.FirebaseLoginRequest;
import com.sharadpal.cloudnotes.dto.LoginRequest;
import com.sharadpal.cloudnotes.dto.RegisterRequest;
import com.sharadpal.cloudnotes.dto.UserProfile;
import com.sharadpal.cloudnotes.service.AuthService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request) {

        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/firebase")
    public ResponseEntity<AuthResponse> firebaseLogin(
            @Valid @RequestBody FirebaseLoginRequest request) {

        return ResponseEntity.ok(authService.loginWithFirebase(request));
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfile> currentUser(
            @AuthenticationPrincipal Jwt jwt) {

        Object rawUserId = jwt.getClaims().get("userId");

        if (!(rawUserId instanceof Number userId)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(
                authService.getProfile(userId.longValue())
        );
    }
}
