package app.funday;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.MySQLContainer;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccountIntegrationTest {
    private static final String PREFIX = "/api/v1";
    private static final String PASSWORD = "local test password only";
    private static final AtomicInteger COUNT = new AtomicInteger(1);
    private static MySQLContainer<?> mysql;
    @Autowired MockMvc web;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        var url = System.getenv("TEST_DB_URL");
        if (url == null || url.isBlank()) {
            mysql = new MySQLContainer<>("mysql:8.0.46").withDatabaseName("quest").withUsername("quest_test").withPassword(UUID.randomUUID().toString());
            mysql.start();
            registry.add("spring.datasource.url", mysql::getJdbcUrl);
            registry.add("spring.datasource.username", mysql::getUsername);
            registry.add("spring.datasource.password", mysql::getPassword);
        } else {
            registry.add("spring.datasource.url", () -> url);
            registry.add("spring.datasource.username", () -> System.getenv("TEST_DB_USER"));
            registry.add("spring.datasource.password", () -> System.getenv("TEST_DB_PASSWORD"));
        }
        var key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("quest.jwt-secret", () -> Base64.getEncoder().encodeToString(key));
        registry.add("quest.cors-origins", () -> "http://localhost:5173");
    }

    @Test
    void protectedRequestsAndCrossOriginRules() throws Exception {
        web.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
        web.perform(get(PREFIX + "/sync")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("unauthorized"));
        web.perform(post(PREFIX + "/auth/refresh")).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        web.perform(options(PREFIX + "/auth/refresh")
            .header("Origin", "http://localhost:5173").header("Access-Control-Request-Method", "POST")
            .header("Access-Control-Request-Headers", "X-Quest-Client"))
            .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
        web.perform(options(PREFIX + "/auth/refresh")
            .header("Origin", "https://unrelated.example").header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isForbidden());
    }

    @Test
    void deviceCookieRotatesAndLogoutRevokesAccess() throws Exception {
        var account = register();
        var initial = web.perform(form("/auth/login", credentials(account.email(), false), account.ip()))
            .andExpect(status().isOk()).andExpect(cookie().httpOnly("funday_refresh", true))
            .andExpect(cookie().secure("funday_refresh", true)).andReturn();
        var old = initial.getResponse().getCookie("funday_refresh");
        assertThat(old).isNotNull();
        var refreshed = web.perform(form("/auth/refresh", null, account.ip()).cookie(old))
            .andExpect(status().isOk()).andReturn();
        var rotated = refreshed.getResponse().getCookie("funday_refresh");
        assertThat(rotated.getValue()).isNotEqualTo(old.getValue());
        var tokens = json.readTree(refreshed.getResponse().getContentAsByteArray());
        assertThat(tokens.has("refreshToken")).isFalse();
        web.perform(form("/auth/refresh", null, account.ip()).cookie(old)).andExpect(status().isUnauthorized());
        web.perform(form("/auth/logout", null, account.ip()).header("Authorization", bearer(tokens))).andExpect(status().isNoContent());
        web.perform(form("/auth/refresh", null, account.ip()).cookie(rotated)).andExpect(status().isUnauthorized());
        web.perform(get(PREFIX + "/me").header("Authorization", bearer(tokens))).andExpect(status().isUnauthorized());
    }

    @Test
    void ownersCannotReadOrRevokeAnotherAccountAndEventsMergeByIdentity() throws Exception {
        var first = register();
        var second = register();
        var deviceA = login(first);
        var deviceB = login(first);
        var other = login(second);
        var award = Map.of("key", UUID.randomUUID(), "kind", "xp", "id", "task-study", "value", Map.of("campaign", "study", "amount", 20));
        var earned = push(first, deviceA, award);
        assertThat(earned.path("cursor").asLong()).isEqualTo(1);
        assertThat(push(first, deviceA, award).path("cursor").asLong()).isEqualTo(1);
        assertThat(push(first, deviceB, Map.of("key", UUID.randomUUID(), "kind", "xp", "id", "task-study",
            "value", Map.of("campaign", "study", "amount", 20))).path("cursor").asLong()).isEqualTo(1);
        var school = push(first, deviceB, Map.of("key", UUID.randomUUID(), "kind", "xp", "id", "sprint-study",
            "value", Map.of("campaign", "study", "amount", 50)));
        assertThat(school.path("cursor").asLong()).isEqualTo(2);
        web.perform(get(PREFIX + "/sync").header("Authorization", bearer(other)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.changes.length()").value(0));
        web.perform(get(PREFIX + "/me/export").header("Authorization", bearer(deviceA)))
            .andExpect(jsonPath("$.data.totals[0].amount").value(70));

        var owned = web.perform(get(PREFIX + "/auth/sessions").header("Authorization", bearer(deviceA)))
            .andExpect(status().isOk()).andReturn();
        String victim = json.readTree(owned.getResponse().getContentAsByteArray()).get(0).path("id").asText();
        web.perform(delete(PREFIX + "/auth/sessions/" + victim).header("Authorization", bearer(other)))
            .andExpect(status().isNoContent());
        web.perform(get(PREFIX + "/me").header("Authorization", bearer(deviceB))).andExpect(status().isOk());
    }

    @Test
    void deletionCascadesAndDocsGenerate() throws Exception {
        var account = register();
        var token = login(account);
        String owner = token.path("user").path("id").asText();
        push(account, token, Map.of("key", UUID.randomUUID(), "kind", "weight", "id", "2026-12-15",
            "value", Map.of("date", "2026-12-15", "kg", 69.5)));
        var body = json.writeValueAsString(Map.of("password", PASSWORD));
        web.perform(delete(PREFIX + "/me").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isNoContent());
        for (String table : List.of("quest_records", "refresh_tokens", "idempotency_keys", "progress_events", "progress_totals")) {
            assertThat(db.queryForObject("select count(*) from " + table + " where user_id=?", Long.class, owner)).isZero();
        }
        assertThat(db.queryForObject("select count(*) from users where id=?", Long.class, owner)).isZero();
        web.perform(get(PREFIX + "/sync").header("Authorization", bearer(token))).andExpect(status().isUnauthorized());
        var response = web.perform(get("/api-docs")).andExpect(status().isOk()).andReturn().getResponse();
        var doc = json.readTree(response.getContentAsByteArray());
        assertThat(doc.path("paths").has("/api/v1/sync")).isTrue();
        Files.writeString(Path.of("target", "openapi.json"), json.writerWithDefaultPrettyPrinter().writeValueAsString(doc) + "\n");
    }

    @Test
    void repeatedInvalidLoginsAreLimited() throws Exception {
        var account = register();
        for (int attempt = 0; attempt < 10; attempt++) {
            web.perform(form("/auth/login", Map.of("email", account.email(), "password", "incorrect password"), account.ip()))
                .andExpect(status().isUnauthorized());
        }
        web.perform(form("/auth/login", credentials(account.email(), true), account.ip()))
            .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("rate_limited"));
    }

    private record Identity(String email, String ip) {}

    private Identity register() throws Exception {
        var account = new Identity(UUID.randomUUID() + "@example.test", "192.0.2." + COUNT.getAndIncrement());
        web.perform(form("/auth/register", credentials(account.email(), true), account.ip())).andExpect(status().isAccepted());
        return account;
    }

    private JsonNode login(Identity account) throws Exception {
        var response = web.perform(form("/auth/login", credentials(account.email(), true), account.ip()))
            .andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsByteArray());
    }

    private JsonNode push(Identity account, JsonNode token, Map<String, Object> mutation) throws Exception {
        var response = web.perform(form("/sync", Map.of("cursor", 0, "mutations", List.of(mutation)), account.ip())
            .header("Authorization", bearer(token))).andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsByteArray());
    }

    private Map<String, Object> credentials(String email, boolean header) {
        return Map.of("email", email, "password", PASSWORD, "headerRefresh", header, "deviceName", "Test browser");
    }

    private String bearer(JsonNode result) { return "Bearer " + result.path("accessToken").asText(); }

    private MockHttpServletRequestBuilder form(String path, Object body, String ip) throws Exception {
        var request = post(PREFIX + path).header("X-Quest-Client", "web").with(call -> { call.setRemoteAddr(ip); return call; });
        return body == null ? request : request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
    }
}
