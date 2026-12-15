package app.funday.auth;

import app.funday.common.ApiProblem;
import java.time.Clock;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
class AuthRateLimiter {
    private record Bucket(long expires, int count) {}
    private final Map<String, Bucket> buckets = new HashMap<>();
    private final Clock clock;
    private long cleanupAt;

    AuthRateLimiter(Clock clock) { this.clock = clock; }

    synchronized void check(String route, String address, String account, int maxAddress, int maxAccount) {
        long now = clock.instant().getEpochSecond();
        if (now >= cleanupAt) {
            buckets.values().removeIf(bucket -> bucket.expires() <= now);
            cleanupAt = now + 60;
        }
        consume(route + "/ip/" + hash(address), maxAddress, 60, now);
        if (account != null) consume(route + "/user/" + hash(account), maxAccount, 300, now);
    }

    private void consume(String key, int limit, int seconds, long now) {
        var previous = buckets.get(key);
        if (previous != null && previous.expires() > now) {
            if (previous.count() >= limit) throw new ApiProblem(HttpStatus.TOO_MANY_REQUESTS, "rate_limited");
            buckets.put(key, new Bucket(previous.expires(), previous.count() + 1));
        } else {
            if (buckets.size() >= 10_000 && previous == null) throw new ApiProblem(HttpStatus.TOO_MANY_REQUESTS, "rate_limited");
            buckets.put(key, new Bucket(now + seconds, 1));
        }
    }

    private String hash(String value) { return Base64.getEncoder().encodeToString(Secrets.hash(value)); }
}
