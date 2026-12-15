package app.funday.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

@Entity
@Table(name = "users")
public class QuestUser {
    @Id @Column(columnDefinition = "CHAR(36)")
    private String id;
    private String email;
    @Column(name = "password_hash")
    private String passwordHash;
    private String timezone;
    private boolean emailVerified;
    private boolean demo;
    private int failedLogins;
    private Instant lockedUntil;
    private Instant createdAt;
    private Instant updatedAt;
    @Version
    private long version;

    protected QuestUser() {}

    public QuestUser(String email, String passwordHash, ZoneId timezone, Instant now, boolean demo) {
        this.id = UUID.randomUUID().toString();
        this.email = email;
        this.passwordHash = passwordHash;
        this.timezone = timezone.getId();
        this.createdAt = now;
        this.updatedAt = now;
        this.demo = demo;
        this.emailVerified = demo;
    }

    public String id() { return id; }
    public String email() { return email; }
    public String passwordHash() { return passwordHash; }
    public boolean isLocked(Instant now) { return lockedUntil != null && lockedUntil.isAfter(now); }
    public AccountProfile profile() { return new AccountProfile(id, email, timezone, emailVerified, demo); }

    public void loginFailed(Instant now) {
        failedLogins = Math.min(20, failedLogins + 1);
        if (failedLogins >= 5) lockedUntil = now.plusSeconds(Math.min(900, 15L << (failedLogins - 5)));
        updatedAt = now;
    }

    public void loginSucceeded(Instant now) {
        failedLogins = 0;
        lockedUntil = null;
        updatedAt = now;
    }

    public void changePassword(String hash, Instant now) {
        passwordHash = hash;
        loginSucceeded(now);
    }

    public void verifyEmail(Instant now) {
        emailVerified = true;
        updatedAt = now;
    }

    public void setTimezone(ZoneId value, Instant now) {
        timezone = value.getId();
        updatedAt = now;
    }
}
