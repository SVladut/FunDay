package app.funday.user;

import app.funday.auth.SessionStore;
import app.funday.common.ApiProblem;
import app.funday.sync.SyncService;
import java.time.Clock;
import java.time.Instant;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AccountService {
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final SyncService sync;
    private final SessionStore sessions;
    private final Clock clock;

    AccountService(UserRepository users, PasswordEncoder passwords, SyncService sync, SessionStore sessions, Clock clock) {
        this.users = users;
        this.passwords = passwords;
        this.sync = sync;
        this.sessions = sessions;
        this.clock = clock;
    }

    record AccountExport(int version, Instant exportedAt, AccountProfile profile,
                         SyncService.Export data, java.util.List<SessionStore.Device> sessions) {}

    AccountProfile profile(String owner) {
        return users.findById(owner).orElseThrow(ApiProblem::unauthorized).profile();
    }

    @Transactional
    AccountExport export(String owner, String sessionId) {
        var data = sync.export(owner);
        return new AccountExport(1, clock.instant(), profile(owner), data, sessions.devices(owner, sessionId));
    }

    @Transactional
    void delete(String owner, String password) {
        var user = users.lockById(owner).orElseThrow(ApiProblem::unauthorized);
        if (!passwords.matches(password, user.passwordHash())) throw ApiProblem.forbidden();
        users.delete(user);
    }
}
