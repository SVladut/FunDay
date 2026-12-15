package app.funday.auth;

import app.funday.common.ApiProblem;
import app.funday.common.QuestProperties;
import app.funday.user.AccountProfile;
import app.funday.user.QuestUser;
import app.funday.user.UserRepository;
import java.time.Clock;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthenticationService {
    private final UserRepository users;
    private final SessionStore sessions;
    private final PasswordEncoder passwords;
    private final JwtEncoder signer;
    private final QuestProperties props;
    private final AccountMail mail;
    private final Clock clock;
    private final String unusedPassword;

    AuthenticationService(UserRepository users, SessionStore sessions, PasswordEncoder passwords,
                          JwtEncoder signer, QuestProperties props, AccountMail mail, Clock clock) {
        this.users = users;
        this.sessions = sessions;
        this.passwords = passwords;
        this.signer = signer;
        this.props = props;
        this.mail = mail;
        this.clock = clock;
        this.unusedPassword = passwords.encode(Secrets.random());
    }

    record Login(String accessToken, String refreshToken, AccountProfile user) {}

    static String normalized(String email) { return email.strip().toLowerCase(Locale.ROOT); }

    public void register(String email, String password, boolean demo) {
        validatePassword(password);
        var hash = passwords.encode(password);
        if (users.findByEmail(email).isPresent()) return;
        QuestUser account;
        try {
            account = users.saveAndFlush(new QuestUser(email, hash, props.timezone(), clock.instant(), demo));
        } catch (DataIntegrityViolationException duplicate) {
            if (users.findByEmail(email).isPresent()) return;
            throw duplicate;
        }
        if (!demo) mail.issue(account, "verify");
    }

    @Transactional(noRollbackFor = ApiProblem.class)
    public Login login(String email, String password, String device) {
        var now = clock.instant();
        var account = users.lockByEmail(email).orElse(null);
        boolean matches = passwords.matches(password, account == null ? unusedPassword : account.passwordHash());
        if (account == null || account.isLocked(now)) throw ApiProblem.unauthorized();
        if (!matches) {
            account.loginFailed(now);
            throw ApiProblem.unauthorized();
        }
        account.loginSucceeded(now);
        return result(sessions.create(account.id(), device), account.profile());
    }

    Login refresh(String token) {
        var grant = sessions.rotate(token);
        return result(grant, users.findById(grant.userId()).orElseThrow(ApiProblem::unauthorized).profile());
    }

    public void requestReset(String email) {
        users.findByEmail(email).ifPresent(user -> mail.issue(user, "reset"));
    }

    @Transactional
    public void useAccountToken(String token, String purpose, String password) {
        var user = users.lockById(mail.owner(token, purpose)).orElseThrow(ApiProblem::invalid);
        var now = clock.instant();
        mail.consume(token, purpose, user.id(), now);
        if (purpose.equals("verify")) user.verifyEmail(now);
        else {
            validatePassword(password);
            user.changePassword(passwords.encode(password), now);
            sessions.revokeAll(user.id());
        }
    }

    @Transactional
    public void changePassword(String owner, String old, String next) {
        var user = users.lockById(owner).orElseThrow(ApiProblem::unauthorized);
        if (!passwords.matches(old, user.passwordHash())) throw ApiProblem.forbidden();
        validatePassword(next);
        user.changePassword(passwords.encode(next), clock.instant());
        sessions.revokeAll(owner);
    }

    private Login result(SessionStore.Grant grant, AccountProfile user) {
        var now = clock.instant();
        var claims = JwtClaimsSet.builder().issuer(SecurityConfig.ISSUER).subject(grant.userId())
            .issuedAt(now).expiresAt(now.plusSeconds(900)).claim("sid", grant.sessionId()).build();
        var jwt = signer.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims));
        return new Login(jwt.getTokenValue(), grant.refreshToken(), user);
    }

    private void validatePassword(String password) {
        if (password == null || password.codePointCount(0, password.length()) < 10 || password.length() > 256)
            throw new ApiProblem(HttpStatus.BAD_REQUEST, "invalid_password");
    }
}
