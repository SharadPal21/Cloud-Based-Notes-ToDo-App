
package com.sharadpal.cloudnotes.service;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import com.sharadpal.cloudnotes.dto.AuthResponse;
import com.sharadpal.cloudnotes.dto.FirebaseLoginRequest;
import com.sharadpal.cloudnotes.dto.LoginRequest;
import com.sharadpal.cloudnotes.dto.RegisterRequest;
import com.sharadpal.cloudnotes.dto.UserProfile;
import com.sharadpal.cloudnotes.entity.User;
import com.sharadpal.cloudnotes.repository.NoteRepository;
import com.sharadpal.cloudnotes.repository.TodoRepository;
import com.sharadpal.cloudnotes.repository.UserRepository;

import org.springframework.beans.factory.ObjectProvider;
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
import java.util.Map;

@Service
public class AuthService {

    private static final Duration TOKEN_LIFETIME = Duration.ofHours(8);

    private final UserRepository userRepository;
    private final NoteRepository noteRepository;
    private final TodoRepository todoRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final ObjectProvider<FirebaseAuth> firebaseAuthProvider;
    private final boolean claimLegacyDataOnFirstRegistration;

    public AuthService(
            UserRepository userRepository,
            NoteRepository noteRepository,
            TodoRepository todoRepository,
            PasswordEncoder passwordEncoder,
            JwtEncoder jwtEncoder,
            ObjectProvider<FirebaseAuth> firebaseAuthProvider,
            @Value("${app.auth.claim-legacy-data-on-first-registration:false}")
            boolean claimLegacyDataOnFirstRegistration) {

        this.userRepository = userRepository;
        this.noteRepository = noteRepository;
        this.todoRepository = todoRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.firebaseAuthProvider = firebaseAuthProvider;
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

        if (user.getPasswordHash() == null
                || !passwordEncoder.matches(
                        request.password(),
                        user.getPasswordHash())) {

            throw invalidCredentials();
        }

        return createAuthResponse(user);
    }

    @Transactional
    public AuthResponse loginWithFirebase(FirebaseLoginRequest request) {

        FirebaseAuth firebaseAuth = firebaseAuthProvider.getIfAvailable();

        if (firebaseAuth == null) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Firebase Authentication is not configured"
            );
        }

        FirebaseToken decodedToken;

        try {
            decodedToken = firebaseAuth.verifyIdToken(request.idToken(), true);
        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid or expired Firebase authentication token"
            );
        }

        String firebaseUid = decodedToken.getUid();
        Map<String, Object> claims = decodedToken.getClaims();

        Object rawEmail = claims.get("email");
        Object rawEmailVerified = claims.get("email_verified");
        Object rawName = claims.get("name");

        if (!(rawEmail instanceof String emailValue)
                || emailValue.isBlank()
                || !Boolean.TRUE.equals(rawEmailVerified)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "A verified Firebase email address is required"
            );
        }

        String email = normalizeEmail(emailValue);

        User existingFirebaseUser = userRepository
                .findByFirebaseUid(firebaseUid)
                .orElse(null);

        if (existingFirebaseUser != null) {

            if (!normalizeEmail(existingFirebaseUser.getEmail()).equals(email)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Firebase email has changed. Account email update is required."
                );
            }

            return createAuthResponse(existingFirebaseUser);
        }

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email already exists. Continue with CloudNotes sign-in; Firebase account linking is not enabled."
            );
        }

        String name;

        if (rawName instanceof String nameValue && !nameValue.isBlank()) {
            name = nameValue.trim();
        } else {
            name = email.substring(0, email.indexOf('@'));
        }

        if (name.length() > 80) {
            name = name.substring(0, 80);
        }

        boolean firstAccount = userRepository.count() == 0;

        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setFirebaseUid(firebaseUid);
        user.setPasswordHash(null);

        User savedUser = userRepository.saveAndFlush(user);

        if (firstAccount && claimLegacyDataOnFirstRegistration) {
            noteRepository.assignUnownedNotesTo(savedUser);
            todoRepository.assignUnownedTodosTo(savedUser);
        }

        return createAuthResponse(savedUser);
    }

    @Transactional(readOnly = true)
    public UserProfile getProfile(Long userId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Account not found"
                ));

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

        String token = jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();

        return new AuthResponse(
                token,
                "Bearer",
                expiresAt,
                UserProfile.from(user)
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private ResponseStatusException invalidCredentials() {
        return new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
        );
    }
}
