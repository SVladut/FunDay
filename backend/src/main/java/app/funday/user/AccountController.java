package app.funday.user;

import app.funday.auth.AuthenticationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me")
class AccountController {
    private final AccountService accounts;
    private final AuthenticationService auth;

    AccountController(AccountService accounts, AuthenticationService auth) {
        this.accounts = accounts;
        this.auth = auth;
    }

    record DeleteAccount(@NotBlank @Size(max = 256) String password) {}
    record PasswordChange(@NotBlank @Size(max = 256) String currentPassword,
                          @NotBlank @Size(max = 256) String newPassword) {}

    @GetMapping
    AccountProfile profile(@AuthenticationPrincipal Jwt jwt) { return accounts.profile(jwt.getSubject()); }

    @GetMapping("/export")
    ResponseEntity<AccountService.AccountExport> export(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=funday-account.json")
            .body(accounts.export(jwt.getSubject(), jwt.getClaimAsString("sid")));
    }

    @PutMapping("/password")
    ResponseEntity<Void> changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PasswordChange form) {
        auth.changePassword(jwt.getSubject(), form.currentPassword(), form.newPassword());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteAccount form) {
        accounts.delete(jwt.getSubject(), form.password());
        return ResponseEntity.noContent().build();
    }
}
