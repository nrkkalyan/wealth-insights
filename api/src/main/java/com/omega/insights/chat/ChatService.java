package com.omega.insights.chat;

import com.omega.insights.builder.BuilderOptions;
import com.omega.insights.builder.BuilderService;
import com.omega.insights.builder.WidgetSpec;
import com.omega.insights.widget.WidgetCatalog;
import com.omega.insights.widget.WidgetDefinition;
import com.omega.insights.widget.WidgetService;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Answers chat questions. Your AI endpoint answers first when one is configured ({@link AssistantClient}); the
 * built-in {@link ChatMatcher} answers when it is not, or when it fails or answers nothing usable. Either way, a
 * result is an existing widget or a spec the widget builder checks and turns into SQL: no other SQL ever runs.
 */
@Service
public class ChatService {

    private static final Logger log = LoggerFactory.getLogger(ChatService.class);
    private static final int MAX_VALUES = 50;

    private static final int NO_MATCH_EXAMPLES = 4;

    private final BuilderService builder;
    private final WidgetCatalog catalog;
    private final WidgetService widgets;
    private final AssistantClient assistant;
    private final ChatSuggestionService suggestions;

    public ChatService(BuilderService builder, WidgetCatalog catalog, WidgetService widgets,
                       AssistantClient assistant, ChatSuggestionService suggestions) {
        this.builder = builder;
        this.catalog = catalog;
        this.widgets = widgets;
        this.assistant = assistant;
        this.suggestions = suggestions;
    }

    public ChatAnswer answer(String question) {
        BuilderOptions options = builder.options();
        List<WidgetDefinition> enabled = catalog.enabled();
        if (assistant.configured()) {
            Optional<ChatAnswer> answer = assistant.ask(request(question, options, enabled))
                    .flatMap(reply -> fromAssistant(reply, options));
            if (answer.isPresent()) return answer.get();
        }
        return fromMatcher(question, options, enabled);
    }

    // ---------- the built-in matcher ----------

    private ChatAnswer fromMatcher(String question, BuilderOptions options, List<WidgetDefinition> enabled) {
        ChatMatcher matcher = new ChatMatcher(options, enabled, this::valuesOrNone);
        Optional<ChatMatcher.Match> match = matcher.match(question);
        if (match.isEmpty()) return new ChatAnswer(noMatch(options), "matcher", null);
        ChatMatcher.Match m = match.get();
        if (m.widgetId() != null) {
            ChatAnswer.Result result = widgetResult(m.widgetId()).orElse(null);
            return result == null ? new ChatAnswer(noMatch(options), "matcher", null)
                    : new ChatAnswer("This matches the “" + result.title() + "” widget.", "matcher", result);
        }
        Optional<ChatAnswer.Result> result = specResult(m.spec(), null, options);
        // A part-of-whole visual can be refused (e.g. negative values): show bars instead.
        if (result.isEmpty() && !List.of("kpi", "bar", "line", "table").contains(m.spec().visual())) {
            result = specResult(withVisual(m.spec(), "bar"), null, options);
        }
        return result.map(r -> new ChatAnswer("Here is " + lowerFirst(r.title()) + ". "
                        + ChatMatcher.explain(r.spec(), options), "matcher", r))
                .orElseGet(() -> new ChatAnswer(noMatch(options), "matcher", null));
    }

    /**
     * The reply when nothing matched, from the data: the sources the builder reads (widget_source) and the first
     * suggested questions (chat_suggestion).
     */
    String noMatch(BuilderOptions options) {
        StringBuilder text = new StringBuilder("I could not match that to the dashboard's data.");
        List<String> sources = options.sources().stream().map(s -> s.label().toLowerCase(java.util.Locale.ROOT))
                .toList();
        if (!sources.isEmpty()) text.append(" Ask about ").append(orList(sources));
        List<String> examples = suggestions.list().stream().limit(NO_MATCH_EXAMPLES)
                .map(q -> "“" + q + "”").toList();
        if (!examples.isEmpty()) text.append(sources.isEmpty() ? " Try, for example, " : ", for example ")
                .append(orList(examples));
        return text.append('.').toString();
    }

    /** "a", "a or b", "a, b or c". */
    private static String orList(List<String> items) {
        if (items.size() == 1) return items.getFirst();
        return String.join(", ", items.subList(0, items.size() - 1)) + " or " + items.getLast();
    }

    // ---------- your AI endpoint ----------

    private AssistantClient.Request request(String question, BuilderOptions options, List<WidgetDefinition> enabled) {
        return new AssistantClient.Request(
                question,
                AssistantClient.INSTRUCTIONS,
                enabled.stream().map(w -> new AssistantClient.WidgetInfo(w.id(), w.title(), w.description(),
                        w.entity(), w.visual())).toList(),
                options.sources().stream().map(s -> new AssistantClient.SourceInfo(s.code(), s.label(),
                        s.synonyms(),
                        s.fields().stream().map(f -> new AssistantClient.FieldInfo(f.name(), f.label(), f.role(),
                                f.synonyms(), "dimension".equals(f.role()) ? valuesOrNone(s.code(), f.name()).stream()
                                        .limit(MAX_VALUES).toList() : null)).toList())).toList(),
                options.aggregates(),
                options.visuals().stream().map(v -> v.code()).toList());
    }

    /** The endpoint's reply as an answer, or empty when it gave nothing usable (the matcher answers then). */
    private Optional<ChatAnswer> fromAssistant(AssistantClient.Reply reply, BuilderOptions options) {
        String text = reply.reply() == null || reply.reply().isBlank() ? null : reply.reply().trim();
        if (reply.widgetId() != null && !reply.widgetId().isBlank()) {
            Optional<ChatAnswer.Result> result = widgetResult(reply.widgetId().trim());
            if (result.isPresent()) {
                return Optional.of(new ChatAnswer(text != null ? text
                        : "This matches the “" + result.get().title() + "” widget.", "assistant", result.get()));
            }
            log.warn("The chat assistant named widget {}, which is not an enabled widget", reply.widgetId());
        }
        if (reply.spec() != null) {
            Optional<ChatAnswer.Result> result = specResult(reply.spec(), reply.title(), options);
            if (result.isPresent()) {
                return Optional.of(new ChatAnswer(text != null ? text : "Here is " + lowerFirst(result.get().title())
                        + ".", "assistant", result.get()));
            }
        }
        return text == null ? Optional.empty() : Optional.of(new ChatAnswer(text, "assistant", null));
    }

    // ---------- results ----------

    private Optional<ChatAnswer.Result> widgetResult(String widgetId) {
        return catalog.find(widgetId).filter(WidgetDefinition::enabled).map(def -> new ChatAnswer.Result(
                def.title(), def.id(), def.visual(), widgets.data(def.id()), null));
    }

    /** Runs a spec through the widget builder, which checks every part of it; empty when it refuses it. */
    private Optional<ChatAnswer.Result> specResult(WidgetSpec spec, String title, BuilderOptions options) {
        try {
            BuilderService.Preview preview = builder.preview(spec);
            String t = title == null || title.isBlank() ? ChatMatcher.title(spec, options) : title.trim();
            if (t.length() > 100) t = t.substring(0, 99) + "…";
            return Optional.of(new ChatAnswer.Result(t, null, spec.visual(), preview.data(), spec));
        } catch (ResponseStatusException | IllegalStateException e) {
            log.debug("The widget builder refused a chat spec {}: {}", spec, e.getMessage());
            return Optional.empty();
        }
    }

    private List<String> valuesOrNone(String source, String field) {
        try {
            return builder.values(source, field);
        } catch (RuntimeException e) {
            return List.of();
        }
    }

    private static WidgetSpec withVisual(WidgetSpec s, String visual) {
        return new WidgetSpec(s.source(), visual, s.aggregate(), s.measureField(), s.groupField(), s.dateField(),
                s.filterField(), s.filterValue(), s.tableColumns(), s.sortField(), s.sortDesc(), s.limit());
    }

    private static String lowerFirst(String s) {
        if (s.length() > 1 && Character.isUpperCase(s.charAt(0)) && Character.isLowerCase(s.charAt(1))) {
            return Character.toLowerCase(s.charAt(0)) + s.substring(1);
        }
        return s;
    }
}
