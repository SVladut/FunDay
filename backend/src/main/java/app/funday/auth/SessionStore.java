package app.funday.auth;

import app.funday.common.ApiProblem;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class SessionStore {
    static final int VALID_DAYS = 30;
    private final JdbcTemplate db;
    private final Clock clock;

    SessionStore(JdbcTemplate db, Clock clock) { this.db = db; this.clock = clock; }

    record Grant(String sessionId, String userId, String refreshToken) {}
    public record Device(String id, String name, Instant createdAt, Instant updatedAt, boolean current) {}
    private record Session(String owner, byte[] hash, boolean active) {}

    Grant create(String userId, String device) {
        var id = UUID.randomUUID().toString();
        var token = Secrets.random();
        var now = clock.instant();
        db.update("""
            insert into refresh_tokens(id,user_id,verifier_hash,device,created_at,updated_at,expires_at)
            values (?,?,?,?,?,?,?)
            """, id, userId, Secrets.hash(token), device, Timestamp.from(now), Timestamp.from(now),
            Timestamp.from(now.plus(VALID_DAYS, ChronoUnit.DAYS)));
        return new Grant(id, userId, id + "." + token);
    }

    @Transactional
    public Grant rotate(String token) {
        if (token == null || !token.matches("[a-f0-9-]{36}\\.[A-Za-z0-9_-]{43}")) throw ApiProblem.unauthorized();
        String id = token.substring(0, 36);
        var now = clock.instant();
        var rows = db.query("""
            select user_id, verifier_hash, revoked_at is null and expires_at > ? as active
            from refresh_tokens where id = ? for update
            """, (row, index) -> new Session(row.getString("user_id"), row.getBytes("verifier_hash"), row.getBoolean("active")),
            Timestamp.from(now), id);
        if (rows.isEmpty()) throw ApiProblem.unauthorized();
        var session = rows.getFirst();
        if (!MessageDigest.isEqual(session.hash(), Secrets.hash(token.substring(37))) || !session.active()) throw ApiProblem.unauthorized();
        var replacement = Secrets.random();
        db.update("""
            update refresh_tokens set verifier_hash=?, updated_at=?, version=version+1 where id=?
            """, Secrets.hash(replacement), Timestamp.from(now), id);
        return new Grant(id, session.owner(), id + "." + replacement);
    }

    public boolean active(String owner, String sessionId) {
        return Boolean.TRUE.equals(db.queryForObject("""
            select exists(select 1 from refresh_tokens where user_id=? and id=?
                and revoked_at is null and expires_at > ?)
            """, Boolean.class, owner, sessionId, Timestamp.from(clock.instant())));
    }

    public List<Device> devices(String owner, String current) {
        return db.query("""
            select id, device, created_at, updated_at from refresh_tokens where user_id=?
                and revoked_at is null and expires_at > ? order by updated_at desc, id limit 100
            """, (row, index) -> new Device(row.getString("id"), row.getString("device"),
            row.getTimestamp("created_at").toInstant(), row.getTimestamp("updated_at").toInstant(),
            current.equals(row.getString("id"))), owner, Timestamp.from(clock.instant()));
    }

    void revoke(String owner, String device) {
        db.update("update refresh_tokens set revoked_at=?, version=version+1 where user_id=? and id=? and revoked_at is null",
            Timestamp.from(clock.instant()), owner, device);
    }

    public void revokeAll(String owner) {
        db.update("update refresh_tokens set revoked_at=?, version=version+1 where user_id=? and revoked_at is null",
            Timestamp.from(clock.instant()), owner);
    }
}
