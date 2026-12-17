package com.omega.insights.chat;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.omega.insights.builder.BuilderOptions;
import com.omega.insights.builder.WidgetSpec;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Calls your own AI over HTTP, when omega.chat.assistant.url is set. It POSTs a {@link Request} (the question and
 * what the dashboard can show) and expects a {@link Reply}. Whatever comes back is checked by the widget builder
 * before anything runs; when the endpoint fails or answers nothing usable, the built-in matcher answers instead.
 */
@Component
class AssistantClient {

    private static final Logger log = LoggerFactory.getLogger(AssistantClient.class);

    static final String INSTRUCTIONS = """
            You answer questions about an investment dashboard. Reply with JSON: {"reply": "...", "widgetId": "...", \
            "title": "...", "spec": {...}}. All fields are optional. If an existing widget answers the question, set \
            widgetId to its id. Otherwise, if the data can answer it, set spec: source (a source code), visual (one \
            of visuals: kpi for one number, a category visual such as bar or donut with groupField, line with \
            dateField for months, table with tableColumns), aggregate (an aggregate code; with measureField when it \
            needs one), groupField and filterField (dimension fields), filterValue (one of that field's values), \
            sortField, sortDesc, limit (1-100). Use only the codes, field names and values listed here; synonyms are \
            other words people use for a source or field. If neither fits, set only reply.""";

    private final String url;
    private final RestClient client;

    AssistantClient(@Value("${omega.chat.assistant.url:}") String url,
                    @Value("${omega.chat.assistant.api-key:}") String apiKey,
                    @Value("${omega.chat.assistant.timeout:20s}") Duration timeout) {
        this.url = url == null || url.isBlank() ? null : url.trim();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(timeout);
        RestClient.Builder builder = RestClient.builder().requestFactory(factory);
        if (apiKey != null && !apiKey.isBlank()) {
            builder.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey.trim());
        }
        this.client = builder.build();
    }

    boolean configured() {
        return url != null;
    }

    /** The endpoint's reply; empty when it is not configured, fails, times out or answers nothing. */
    Optional<Reply> ask(Request request) {
        if (url == null) return Optional.empty();
        try {
            return Optional.ofNullable(client.post().uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(Reply.class));
        } catch (RuntimeException e) {
            log.warn("The chat assistant at {} did not answer, so the built-in matcher answers: {}", url,
                    e.getMessage());
            return Optional.empty();
        }
    }

    /** What is sent: the question, instructions, the enabled widgets and the data sources the builder can use. */
    record Request(String question, String instructions, List<WidgetInfo> widgets, List<SourceInfo> sources,
                   List<BuilderOptions.Aggregate> aggregates, List<String> visuals) {}

    record WidgetInfo(String id, String title, String description, String entity, String visual) {}

    /** synonyms: other words people use for it; absent when there are none. */
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    record SourceInfo(String code, String label, List<String> synonyms, List<FieldInfo> fields) {}

    /** values: the values a dimension takes (for filters); null for other fields. synonyms: as for a source. */
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    record FieldInfo(String name, String label, String role, List<String> synonyms, List<String> values) {}

    /** What the endpoint answers. Every field is optional. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Reply(String reply, String widgetId, String title, WidgetSpec spec) {}
}
