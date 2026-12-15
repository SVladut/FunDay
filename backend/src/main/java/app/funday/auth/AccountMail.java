package app.funday.auth;

import app.funday.common.ApiProblem;
import app.funday.common.QuestProperties;
import app.funday.user.QuestUser;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.Objects;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
class AccountMail {
    private final JdbcTemplate db;
    private final QuestProperties props;
    private final ObjectProvider<JavaMailSender> sender;
    private final Clock clock;
    private final boolean development;
    private final String smtpHost;

    AccountMail(JdbcTemplate db, QuestProperties props, ObjectProvider<JavaMailSender> sender, Clock clock,
                Environment environment, @Value("${spring.mail.host:}") String smtpHost) {
        this.db = db;
        this.props = props;
        this.sender = sender;
        this.clock = clock;
        this.development = environment.acceptsProfiles(Profiles.of("dev"));
        this.smtpHost = smtpHost;
    }

    void issue(QuestUser user, String purpose) {
        var mail = smtpHost.isBlank() ? null : sender.getIfAvailable();
        if (mail == null && !development) return;
        var token = Secrets.random();
        var now = clock.instant();
        db.update("""
            insert into account_tokens(token_hash,user_id,purpose,created_at,expires_at) values(?,?,?,?,?)
            on duplicate key update token_hash=values(token_hash), created_at=values(created_at), expires_at=values(expires_at)
            """, Secrets.hash(token), user.id(), purpose, Timestamp.from(now), Timestamp.from(now.plusSeconds(1800)));
        String link = props.frontendUrl().replaceFirst("#.*$", "") + "#" + purpose + "=" + token;
        if (mail == null) {
            LoggerFactory.getLogger(AccountMail.class).info("Development {} link: {}", purpose, link);
            return;
        }
        try {
            var message = new SimpleMailMessage();
            if (props.mailFrom() != null && !props.mailFrom().isBlank()) message.setFrom(props.mailFrom());
            message.setTo(user.email());
            message.setSubject(purpose.equals("reset") ? "Resetează parola FunDay" : "Confirmă adresa pentru FunDay");
            message.setText("Poți deschide acest link în următoarele 30 de minute.\n\n" + link);
            mail.send(message);
        } catch (org.springframework.mail.MailException unavailable) {
            LoggerFactory.getLogger(AccountMail.class).warn("Account email could not be sent");
        }
    }

    String owner(String token, String purpose) {
        return db.query("""
            select user_id from account_tokens where token_hash=? and purpose=? and expires_at>?
            """, (row, index) -> row.getString(1), Secrets.hash(token), purpose, Timestamp.from(clock.instant()))
            .stream().findFirst().orElseThrow(ApiProblem::invalid);
    }

    void consume(String token, String purpose, String expectedOwner, Instant now) {
        int affected = db.update("delete from account_tokens where token_hash=? and user_id=? and purpose=? and expires_at>?",
            Secrets.hash(token), Objects.requireNonNull(expectedOwner), purpose, Timestamp.from(now));
        if (affected != 1) throw ApiProblem.invalid();
    }
}
