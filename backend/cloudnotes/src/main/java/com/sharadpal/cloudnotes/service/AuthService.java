package com.sharadpal.cloudnotes.service;

import com.sharadpal.cloudnotes.dto.AuthResponse;
import com.sharadpal.cloudnotes.dto.LoginRequest;
import com.sharadpal.cloudnotes.dto.RegisterRequest;
import com.sharadpal.cloudnotes.dto.UserProfile;
import com.sharadpal.cloudnotes.entity.User;
import com.sharadpal.cloudnotes.repository.NoteRepository;
import com.sharadpal.cloudnotes.repository.TodoRepository;
import com.sharadpal.cloudnotes.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;

@Service
public class AuthService {

    private static final Duration TOKEN_LIFETIME = Duration.ofHours(8);

    private final UserRepository userRepository;
    private final NoteRepository noteRepository;
    private final TodoRepository todoRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final boolean claimLegacyDataOnFirstRegistration;

    public AuthService(
            UserRepository userRepository,
            NoteRepository noteRepository,
            TodoRepository todoRepository,
            PasswordEncoder passwordEncoder,
            JwtEncoder jwtEncoder,
            @Value("${app.auth.claim-legacy-data-on-first-registration:false}") boolean claimLegacyDataOnFirstRegistration) {
        this.userRepository = userRepository;
        this.noteRepository = noteRepository;
        this.todoRepository = todoRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.claimLegacyDataOnFirstRegistration = claimLegacyDataOnFirstRegistration;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String name = request.name().trim();
        String email = normalizeEmail(request.email());
        String rawPassword = request.password();

        if (rawPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password must be no more than 72 UTF-8 bytes"
            );
        }

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email already exists"
            );
        }

        boolean firstAccount = userRepository.count() == 0;

        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        User savedUser = userRepository.saveAndFlush(user);

        if (firstAccount && claimLegacyDataOnFirstRegistration) {
            noteRepository.assignUnownedNotesTo(savedUser);
            todoRepository.assignUnownedTodosTo(savedUser);
        }

        return createAuthResponse(savedUser);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(this::invalidCredentials);

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw invalidCredentials();
        }

        return createAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public UserProfile getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        return UserProfile.from(user);
    }

    private AuthResponse createAuthResponse(User user) {
        Instant issuedAt = Instant.now();
        Instant expiresAt = issuedAt.plus(TOKEN_LIFETIME);

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("cloudnotes")
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("name", user.getName())
                .build();

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();

        return new AuthResponse(token, "Bearer", expiresAt, UserProfile.from(user));
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private ResponseStatusException invalidCredentials() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
    }
}
