package app.funday.sync;

import app.funday.common.ApiProblem;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SyncService {
    private static final int PAGE_SIZE = 200;
    private static final long MAX_BATCH_SIZE = 1_200_000;
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final Clock clock;

    SyncService(JdbcTemplate db, ObjectMapper json, Clock clock) { this.db = db; this.json = json; this.clock = clock; }

    public record Mutation(@NotNull UUID key, @NotBlank @Size(max = 32) String kind,
                           @NotBlank @Size(max = 200) String id, JsonNode value, boolean deleted) {}
    public record SyncRequest(@Min(0) long cursor, @NotNull @Size(max = 150) List<@NotNull @Valid Mutation> mutations) {}
    public record Change(String kind, String id, JsonNode value, boolean deleted, long revision, Instant updatedAt) {}
    public record Page(long cursor, boolean more, boolean initialized, List<Change> changes) {}
    public record Total(String metric, String scope, long amount) {}
    public record Export(List<Change> records, List<Total> totals) {}

    @Transactional
    public Page sync(String owner, SyncRequest request) {
        long current = lock(owner);
        if (request.cursor() > current) throw ApiProblem.invalid();
        validate(request.mutations());
        var revision = apply(owner, current, request.mutations());
        return page(owner, request.cursor(), revision);
    }

    @Transactional
    public Export export(String owner) {
        lock(owner);
        var records = query(owner, 0, Integer.MAX_VALUE);
        var totals = db.query("select metric,scope_id,amount from progress_totals where user_id=? order by metric,scope_id",
            (row, index) -> new Total(row.getString("metric"), row.getString("scope_id"), row.getLong("amount")), owner);
        return new Export(records, totals);
    }

    private long lock(String id) {
        return db.query("select sync_revision from users where id=? for update", (row, index) -> row.getLong(1), id)
            .stream().findFirst().orElseThrow(ApiProblem::unauthorized);
    }

    private void validate(List<Mutation> mutations) {
        long length = 0;
        var keys = new HashSet<UUID>();
        for (var mutation : mutations) {
            SyncPayload.validate(mutation);
            if (!keys.add(mutation.key())) throw ApiProblem.invalid();
            if (mutation.value() != null) length += mutation.value().toString().length();
        }
        if (length > MAX_BATCH_SIZE) throw ApiProblem.invalid();
    }

    private long apply(String owner, long revision, List<Mutation> mutations) {
        var now = Timestamp.from(clock.instant());
        for (var mutation : mutations) {
            int seen = db.update("""
                insert ignore into idempotency_keys(user_id,id,created_at) values(?,?,?)
                """, owner, mutation.key().toString(), now);
            if (seen == 0) continue;
            long next = revision + 1;
            var payload = mutation.value() == null ? null : mutation.value().toString();
            if (SyncPayload.EVENTS.contains(mutation.kind())) {
                int inserted = db.update("""
                    insert ignore into progress_events(user_id,kind,event_id,payload,created_at,version) values(?,?,?,?,?,?)
                    """, owner, mutation.kind(), mutation.id(), payload, now, next);
                if (inserted == 0) continue;
                updateTotals(owner, mutation, now);
            } else {
                db.update("""
                    insert into quest_records(user_id,kind,record_id,payload,deleted,created_at,updated_at,version)
                    values(?,?,?,?,?,?,?,?)
                    on duplicate key update payload=values(payload), deleted=values(deleted),
                        updated_at=values(updated_at), version=values(version)
                    """, owner, mutation.kind(), mutation.id(), payload, mutation.deleted(), now, now, next);
                if ("setting".equals(mutation.kind()) && "timezone".equals(mutation.id()) && !mutation.deleted()) {
                    db.update("update users set timezone=?,updated_at=?,version=version+1 where id=?",
                        mutation.value().asText(), now, owner);
                }
            }
            revision = next;
        }
        if (!mutations.isEmpty()) db.update("update users set sync_revision=? where id=?", revision, owner);
        return revision;
    }

    private void updateTotals(String owner, Mutation mutation, Timestamp now) {
        JsonNode node = mutation.value();
        String scope = switch (mutation.kind()) {
            case "xp" -> node.path("campaign").asText();
            case "event" -> node.path("campaign").asText("all");
            case "chest-drop" -> node.path("date").asText();
            default -> "all";
        };
        String metric = "event".equals(mutation.kind()) ? node.path("metric").asText() : mutation.kind();
        db.update("""
            insert into progress_totals(user_id,metric,scope_id,amount,updated_at) values(?,?,?,?,?)
            on duplicate key update amount=amount+values(amount), updated_at=values(updated_at)
            """, owner, metric, scope, node.path("amount").asLong(), now);
    }

    private Page page(String owner, long cursor, long revision) {
        var records = query(owner, cursor, PAGE_SIZE + 1);
        boolean more = records.size() > PAGE_SIZE;
        var changes = more ? records.subList(0, PAGE_SIZE) : records;
        return new Page(more ? changes.getLast().revision() : revision, more, revision > 0, changes);
    }

    private List<Change> query(String owner, long cursor, int limit) {
        return db.query("""
            select kind, record_id, payload, deleted, version, updated_at from (
                select kind, record_id, payload, deleted, version, updated_at
                from quest_records where user_id=? and version>?
                union all
                select kind, event_id, payload, false, version, created_at
                from progress_events where user_id=? and version>?
            ) changes order by version limit ?
            """, (row, index) -> new Change(row.getString("kind"), row.getString("record_id"),
            decode(row.getString("payload")), row.getBoolean("deleted"), row.getLong("version"),
            row.getTimestamp("updated_at").toInstant()), owner, cursor, owner, cursor, limit);
    }

    private JsonNode decode(String payload) {
        if (payload == null) return null;
        try { return json.readTree(payload); }
        catch (JsonProcessingException failure) { throw new IllegalStateException("Invalid stored record", failure); }
    }
}
