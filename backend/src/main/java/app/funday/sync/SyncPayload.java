package app.funday.sync;

import app.funday.common.ApiProblem;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Set;

final class SyncPayload {
    static final Set<String> EVENTS = Set.of("event", "xp", "scroll-credit", "chest-drop");
    private static final Set<String> COLLECTIONS = Set.of("task", "reward", "alternative", "book-history",
        "mock-exam", "chest", "inventory", "achievement", "title", "scene", "quest", "bad-day", "boss",
        "checkin", "weight", "feedback", "challenge-focus", "setting", "profile");
    private static final Set<String> CAMPAIGNS = Set.of("study", "reading", "body", "home");
    private static final Set<String> METRICS = Set.of("task", "sprint", "focus", "pages", "questions",
        "behavior", "mock", "boss", "day", "water", "walk", "cook", "sleep");
    private static final Set<String> CONDITIONS = Set.of("xp", "combo", "chests", "boss", "quests", "story",
        "collection", "companion", "consistency", "scroll", "rewards", "dice", "adaptive", "comeback");

    private SyncPayload() {}

    static void validate(SyncService.Mutation mutation) {
        var kind = mutation.kind();
        var id = mutation.id();
        var node = mutation.value();
        require(id.codePoints().noneMatch(Character::isISOControl));
        require(EVENTS.contains(kind) || COLLECTIONS.contains(kind));
        if (mutation.deleted()) {
            require(!EVENTS.contains(kind) && (node == null || node.isNull()));
            return;
        }
        require(node != null && node.toString().length() <= 8192);
        switch (kind) {
            case "task" -> {
                var item = identified(node, id);
                text(item.path("title"), 200);
                require(item.path("firstStep").isTextual() && item.path("firstStep").asText().length() <= 200);
                oneOf(item.path("campaignId"), CAMPAIGNS);
                integer(item.path("durationMin"), 1, 180);
                oneOf(item.path("type"), Set.of("main", "bonus"));
                bool(item.path("recurring")); bool(item.path("split"));
                integer(item.path("skipCount"), 0, 10_000_000);
                nullableDate(item.path("doneOn")); nullableDate(item.path("skippedOn"));
            }
            case "reward", "alternative" -> text(identified(node, id).path("name"), 200);
            case "book-history" -> book(identified(node, id));
            case "mock-exam" -> {
                var item = identified(node, id);
                date(item.path("date")); integer(item.path("score"), 0, 950); bool(item.path("demo"));
            }
            case "chest" -> {
                var item = identified(node, id);
                text(item.path("name"), 200); oneOf(item.path("rarity"), Set.of("common","uncommon","rare","legendary"));
                oneOf(item.path("reason"), Set.of("sprint","task","comeback","boss","mock","dev"));
                oneOf(item.path("kind"), Set.of("xp","scroll","cosmetic","reward","keepsake"));
                if (item.path("value").isTextual()) text(item.path("value"), 140);
                else integer(item.path("value"), 0, 10_000_000);
                if (item.has("seasonId")) text(item.path("seasonId"), 140);
                if (item.has("campaign")) oneOf(item.path("campaign"), CAMPAIGNS);
            }
            case "event" -> {
                matchingId(node.path("id"), id);
                date(node.path("date")); oneOf(node.path("metric"), METRICS);
                integer(node.path("amount"), 0, 10_000_000); integer(node.path("xp"), 0, 10_000_000);
                bool(node.path("practice")); bool(node.path("eligible"));
                if (node.has("campaign")) oneOf(node.path("campaign"), CAMPAIGNS);
                for (String field : Set.of("score", "bossScore", "bossFocus")) {
                    if (node.has(field)) integer(node.path(field), 0, 10_000_000);
                }
            }
            case "xp" -> {
                oneOf(node.path("campaign"), CAMPAIGNS);
                integer(node.path("amount"), 1, 10_000_000);
            }
            case "scroll-credit" -> integer(node.path("amount"), -10_000_000, 10_000_000);
            case "chest-drop" -> { date(node.path("date")); integer(node.path("amount"), 1, 10_000_000); }
            case "inventory", "achievement", "scene", "quest", "boss" -> matchingId(node, id);
            case "title" -> { text(node, 200); matchingId(node, id); }
            case "bad-day" -> { date(node); matchingId(node, id); }
            case "checkin" -> { date(node.path("date")); matchingId(node.path("date"), id); integer(node.path("minutes"), 0, 720); }
            case "weight" -> {
                date(node.path("date")); matchingId(node.path("date"), id);
                require(node.path("kg").isNumber() && node.path("kg").asDouble() >= 20 && node.path("kg").asDouble() <= 500);
            }
            case "feedback" -> {
                date(node.path("date")); matchingId(node.path("date"), id);
                oneOf(node.path("adjustment"), Set.of("less","more","theme"));
                require(node.path("note").isTextual() && node.path("note").asText().length() <= 500);
            }
            case "challenge-focus" -> { dateText(id); text(node, 140); }
            case "setting" -> setting(id, node);
            case "profile" -> profile(id, node);
            default -> throw ApiProblem.invalid();
        }
    }

    private static void setting(String id, JsonNode node) {
        switch (id) {
            case "name" -> text(node, 24);
            case "style" -> oneOf(node, Set.of("fox","cat","bear","bunny","raccoon","owl","panda","penguin"));
            case "color" -> oneOf(node, Set.of("lavender","blue","peach","mint","sun","rose","teal","cocoa"));
            case "sound", "haptics", "weight", "plain" -> bool(node);
            case "messages" -> oneOf(node, Set.of("all","few","off"));
            case "theme" -> oneOf(node, Set.of("auto","light","dark"));
            case "windDown" -> require(node.isTextual() && (node.asText().isEmpty() || validTime(node.asText())));
            case "examDate" -> { if (!node.isTextual() || !node.asText().isEmpty()) date(node); }
            case "questionGoal" -> integer(node, 0, 10_000_000);
            case "scrollPerSprint" -> integer(node, 0, 60);
            case "chestCap" -> integer(node, 1, 20);
            case "timezone" -> zone(node.asText());
            case "mechanics" -> {
                require(node.isObject() && node.size() <= CONDITIONS.size());
                node.fields().forEachRemaining(field -> { require(CONDITIONS.contains(field.getKey())); bool(field.getValue()); });
            }
            default -> throw ApiProblem.invalid();
        }
    }

    private static void profile(String id, JsonNode node) {
        switch (id) {
            case "book" -> book(node);
            case "onboarding" -> bool(node);
            case "tourStep" -> {
                if (!node.isNull()) oneOf(node, Set.of("tasks","gentle","timer","campaigns","story","collection",
                    "rewards","scroll","review","settings"));
            }
            case "visited", "lastAction", "comeback" -> nullableDate(node);
            case "equipped" -> {
                require(node.isObject() && node.size() <= 4);
                node.fields().forEachRemaining(field -> {
                    require(Set.of("hat","scarf","background","outfit").contains(field.getKey()));
                    text(field.getValue(), 140);
                });
            }
            case "combo" -> {
                integer(node.path("count"), 0, 10_000_000);
                timestamp(node.path("lastAt"));
                if (!node.path("pausedAt").isNull()) timestamp(node.path("pausedAt"));
            }
            case "activeSprint" -> {
                if (node.isNull()) return;
                text(node.path("id"), 140);
                require(node.path("taskId").isTextual() && node.path("taskId").asText().length() <= 140);
                oneOf(node.path("campaign"), CAMPAIGNS);
                text(node.path("title"), 200);
                require(node.path("duration").isInt() && Set.of(10,25).contains(node.path("duration").asInt()));
                integer(node.path("remaining"), 0, 1500);
                if (!node.path("endAt").isNull()) timestamp(node.path("endAt"));
            }
            case "extensions" -> {
                var windows = node.path("localReminderWindows");
                require(windows.isArray() && windows.size() <= 24);
                windows.forEach(window -> {
                    require(window.path("start").isTextual() && validTime(window.path("start").asText()));
                    require(window.path("end").isTextual() && validTime(window.path("end").asText()));
                });
                bool(node.path("presenceOptIn"));
            }
            default -> throw ApiProblem.invalid();
        }
    }

    private static JsonNode identified(JsonNode container, String id) {
        integer(container.path("order"), 0, 10_000_000);
        var item = container.path("item");
        matchingId(item.path("id"), id);
        return item;
    }

    private static void book(JsonNode item) {
        text(item.path("id"), 140); text(item.path("name"), 200);
        integer(item.path("total"), 1, 10_000_000);
        integer(item.path("page"), 0, item.path("total").asLong()); date(item.path("start"));
    }

    static ZoneId zone(String zone) {
        if (!ZoneId.getAvailableZoneIds().contains(zone) && !"UTC".equals(zone)) throw ApiProblem.invalid();
        return ZoneId.of(zone);
    }

    private static boolean validTime(String time) { return time.matches("([01]\\d|2[0-3]):[0-5]\\d"); }
    private static void date(JsonNode node) { require(node.isTextual()); dateText(node.asText()); }
    private static void dateText(String date) {
        require(date.matches("\\d{4}-\\d{2}-\\d{2}"));
        try { LocalDate.parse(date); } catch (DateTimeParseException failure) { throw ApiProblem.invalid(); }
    }
    private static void nullableDate(JsonNode node) { if (!node.isNull()) date(node); }
    private static void matchingId(JsonNode node, String id) { require(node.isTextual() && id.equals(node.asText())); }
    private static void timestamp(JsonNode node) { integer(node, 0, 9_007_199_254_740_991L); }
    private static void integer(JsonNode node, long min, long max) {
        require(node.isIntegralNumber() && node.canConvertToLong() && node.asLong() >= min && node.asLong() <= max);
    }
    private static void text(JsonNode node, int limit) {
        require(node.isTextual() && !node.asText().isBlank() && node.asText().length() <= limit);
    }
    private static void oneOf(JsonNode node, Set<String> values) { require(node.isTextual() && values.contains(node.asText())); }
    private static void bool(JsonNode node) { require(node.isBoolean()); }
    private static void require(boolean valid) { if (!valid) throw ApiProblem.invalid(); }
}
