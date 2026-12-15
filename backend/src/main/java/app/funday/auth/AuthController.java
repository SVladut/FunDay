package app.funday.auth;

import app.funday.common.QuestProperties;
import app.funday.user.AccountProfile;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private static final String COOKIE = "funday_refresh";
    private final AuthenticationService auth;
    private final SessionStore sessions;
    private final AuthRateLimiter limits;
    private final QuestProperties props;

    AuthController(AuthenticationService auth, SessionStore sessions, AuthRateLimiter limits, QuestProperties props) {
        this.auth = auth;
        this.sessions = sessions;
        this.limits = limits;
        this.props = props;
    }

    record Credentials(@NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 256) String password,
                       @Size(max = 80) String deviceName, boolean headerRefresh) {}
    record Address(@NotBlank @Email @Size(max = 254) String email) {}
    record Token(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token) {}
    record Reset(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
                 @NotBlank @Size(max = 256) String password) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Tokens(String accessToken, String refreshToken, AccountProfile user) {}

    @PostMapping("/register")
    ResponseEntity<Void> register(@Valid @RequestBody Credentials form, HttpServletRequest request) {
        var email = AuthenticationService.normalized(form.email());
        limits.check("register", request.getRemoteAddr(), null, 6, 0);
        auth.register(email, form.password(), false);
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/login")
    ResponseEntity<Tokens> login(@Valid @RequestBody Credentials form, HttpServletRequest request) {
        var email = AuthenticationService.normalized(form.email());
        limits.check("login", request.getRemoteAddr(), email, 24, 10);
        var device = form.deviceName() == null || form.deviceName().isBlank() ? "Browser" : form.deviceName().strip();
        return tokens(auth.login(email, form.password(), device), form.headerRefresh());
    }

    @PostMapping("/refresh")
    ResponseEntity<Tokens> refresh(@CookieValue(name = COOKIE, required = false) String cookie,
                                   @RequestHeader(name = SecurityConfig.REFRESH_HEADER, required = false) String header,
                                   HttpServletRequest request) {
        limits.check("refresh", request.getRemoteAddr(), null, 90, 0);
        return tokens(auth.refresh(header == null ? cookie : header), header != null);
    }

    @GetMapping("/sessions")
    List<SessionStore.Device> sessions(@AuthenticationPrincipal Jwt jwt) {
        return sessions.devices(jwt.getSubject(), jwt.getClaimAsString("sid"));
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        sessions.revoke(jwt.getSubject(), jwt.getClaimAsString("sid"));
        return cleared();
    }

    @PostMapping("/logout-all")
    ResponseEntity<Void> logoutAll(@AuthenticationPrincipal Jwt jwt) {
        sessions.revokeAll(jwt.getSubject());
        return cleared();
    }

    @DeleteMapping("/sessions/{id}")
    ResponseEntity<Void> deleteSession(@AuthenticationPrincipal Jwt jwt, @PathVariable java.util.UUID id) {
        sessions.revoke(jwt.getSubject(), id.toString());
        return id.toString().equals(jwt.getClaimAsString("sid")) ? cleared() : ResponseEntity.noContent().build();
    }

    @PostMapping("/forgot-password")
    ResponseEntity<Void> forgot(@Valid @RequestBody Address form, HttpServletRequest request) {
        var email = AuthenticationService.normalized(form.email());
        limits.check("forgot", request.getRemoteAddr(), email, 10, 4);
        auth.requestReset(email);
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/reset-password")
    ResponseEntity<Void> reset(@Valid @RequestBody Reset form, HttpServletRequest request) {
        limits.check("reset", request.getRemoteAddr(), null, 12, 0);
        auth.useAccountToken(form.token(), "reset", form.password());
        return cleared();
    }

    @PostMapping("/verify-email")
    ResponseEntity<Void> verify(@Valid @RequestBody Token form, HttpServletRequest request) {
        limits.check("verify", request.getRemoteAddr(), null, 12, 0);
        auth.useAccountToken(form.token(), "verify", null);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<Tokens> tokens(AuthenticationService.Login login, boolean header) {
        var response = ResponseEntity.ok();
        if (!header) response.header(HttpHeaders.SET_COOKIE, cookie(login.refreshToken(), SessionStore.VALID_DAYS * 86400L));
        return response.body(new Tokens(login.accessToken(), header ? login.refreshToken() : null, login.user()));
    }

    private ResponseEntity<Void> cleared() {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", 0)).build();
    }

    private String cookie(String token, long seconds) {
        return ResponseCookie.from(COOKIE, token).httpOnly(true).secure(props.cookieSecure())
            .sameSite(props.cookieSameSite()).path("/api/v1/auth").maxAge(seconds).build().toString();
    }
}
