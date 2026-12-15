package app.funday.common;

import java.time.ZoneId;
import java.util.Base64;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("quest")
public record QuestProperties(
    String jwtSecret, List<String> corsOrigins, boolean cookieSecure, String cookieSameSite,
    ZoneId timezone, String frontendUrl, String mailFrom, int argonMemory, String demoEmail, String demoPassword
) {
    public QuestProperties {
        corsOrigins = corsOrigins == null ? List.of() : corsOrigins.stream().filter(value -> !value.isBlank()).toList();
        if (corsOrigins.stream().anyMatch(origin -> !origin.matches("https?://[^/\\s*]+"))) {
            throw new IllegalArgumentException("CORS_ALLOWED_ORIGINS must contain exact HTTP origins");
        }
        if (!List.of("Lax", "Strict", "None").contains(cookieSameSite) || ("None".equals(cookieSameSite) && !cookieSecure)) {
            throw new IllegalArgumentException("Invalid refresh cookie options");
        }
        if (argonMemory < 19456 || argonMemory > 262144) throw new IllegalArgumentException("Invalid ARGON_MEMORY_KIB");
    }

    public byte[] signingKey() {
        if (jwtSecret == null || jwtSecret.isBlank()) throw new IllegalArgumentException("JWT_SECRET is required");
        byte[] key = Base64.getDecoder().decode(jwtSecret);
        if (key.length < 32) throw new IllegalArgumentException("JWT_SECRET must decode to at least 32 bytes");
        return key;
    }
}
