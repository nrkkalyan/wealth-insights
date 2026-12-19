package com.omega.insights.chat;

import com.omega.insights.builder.BuilderOptions;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * The chat assistant's vocabulary: other words for each source and field of the widget builder, besides their labels
 * (widget_source.synonyms, widget_source_field.synonyms, comma-separated). The built-in matcher understands them and
 * they are sent to the AI endpoint.
 */
@Service
@Transactional
public class ChatVocabularyService {

    static final int MAX_WORDS = 15;
    static final int MAX_WORD_LENGTH = 40;
    /** The width of the synonyms columns. */
    static final int MAX_STORED = 300;

    private final JdbcTemplate jdbc;

    public ChatVocabularyService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Source(String code, String label, List<String> synonyms, List<Field> fields) {}

    public record Field(String name, String label, String role, List<String> synonyms) {}

    /** A change: the new words of the sources and fields listed; those not listed keep theirs. */
    public record SourceChange(String code, List<String> synonyms, List<FieldChange> fields) {}

    public record FieldChange(String name, List<String> synonyms) {}

    @Transactional(readOnly = true)
    public List<Source> list() {
        Map<String, List<Field>> fields = new LinkedHashMap<>();
        jdbc.query("""
                SELECT source_code, column_name, label, field_role, synonyms FROM ui_widget_source_field
                ORDER BY source_code, sort_order
                """, rs -> {
            fields.computeIfAbsent(rs.getString(1), k -> new ArrayList<>()).add(new Field(rs.getString(2),
                    rs.getString(3), rs.getString(4), BuilderOptions.synonyms(rs.getString(5))));
        });
        return jdbc.query("SELECT code, label, synonyms FROM ui_widget_source ORDER BY sort_order",
                (rs, n) -> new Source(rs.getString(1), rs.getString(2), BuilderOptions.synonyms(rs.getString(3)),
                        fields.getOrDefault(rs.getString(1), List.of())));
    }

    /** Applies the changes, all or none, and returns the whole vocabulary. */
    public List<Source> update(List<SourceChange> changes) {
        if (changes == null) throw bad("List the sources to change");
        Map<String, Source> current = new LinkedHashMap<>();
        list().forEach(s -> current.put(s.code(), s));
        for (SourceChange c : changes) {
            Source source = current.get(c.code());
            if (source == null) throw bad("Unknown source: " + c.code());
            if (c.synonyms() != null) {
                jdbc.update("UPDATE ui_widget_source SET synonyms = ? WHERE code = ?",
                        stored(c.synonyms(), source.label()), source.code());
            }
            for (FieldChange f : c.fields() == null ? List.<FieldChange>of() : c.fields()) {
                Field field = source.fields().stream().filter(x -> x.name().equals(f.name())).findFirst()
                        .orElseThrow(() -> bad("Unknown field of " + source.label() + ": " + f.name()));
                if (f.synonyms() == null) continue;
                jdbc.update("UPDATE ui_widget_source_field SET synonyms = ? WHERE source_code = ? AND column_name = ?",
                        stored(f.synonyms(), source.label() + " · " + field.label()), source.code(), field.name());
            }
        }
        return list();
    }

    /** The words as stored: trimmed, comma-separated, or null when there are none. */
    static String stored(List<String> words, String of) {
        List<String> clean = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String raw : words) {
            String w = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
            if (w.isEmpty()) continue;
            if (w.contains(",")) throw bad(of + ": \"" + w + "\" has a comma; give each word or phrase separately");
            if (w.length() > MAX_WORD_LENGTH) {
                throw bad(of + ": a word or phrase can be up to " + MAX_WORD_LENGTH + " characters");
            }
            if (!seen.add(w.toLowerCase(Locale.ROOT))) throw bad(of + ": \"" + w + "\" is listed twice");
            clean.add(w);
        }
        if (clean.size() > MAX_WORDS) throw bad(of + ": up to " + MAX_WORDS + " words or phrases");
        String joined = String.join(", ", clean);
        if (joined.length() > MAX_STORED) throw bad(of + ": the words are too long together");
        return clean.isEmpty() ? null : joined;
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
