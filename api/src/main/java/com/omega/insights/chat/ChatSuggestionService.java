package com.omega.insights.chat;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** The questions the chat assistant suggests (the chat_suggestion table), in the order they are shown. */
@Service
@Transactional
public class ChatSuggestionService {

    static final int MAX_QUESTIONS = 20;
    static final int MAX_LENGTH = 200;

    private final JdbcTemplate jdbc;

    public ChatSuggestionService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<String> list() {
        return jdbc.queryForList("SELECT question FROM ui_chat_suggestion ORDER BY sort_order, id", String.class);
    }

    /** Replaces the questions with these, in this order; 400 when one is blank, too long or listed twice. */
    public List<String> replace(List<String> questions) {
        if (questions == null) throw bad("Send the list of questions");
        if (questions.size() > MAX_QUESTIONS) throw bad("At most " + MAX_QUESTIONS + " questions");
        List<String> clean = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String q : questions) {
            String t = q == null ? "" : q.strip().replaceAll("\\s+", " ");
            if (t.isEmpty()) throw bad("A question is empty");
            if (t.length() > MAX_LENGTH) throw bad("A question is longer than " + MAX_LENGTH + " characters: " + t);
            if (!seen.add(t.toLowerCase(Locale.ROOT))) throw bad("This question is listed twice: " + t);
            clean.add(t);
        }
        jdbc.update("DELETE FROM ui_chat_suggestion");
        for (int i = 0; i < clean.size(); i++) {
            jdbc.update("INSERT INTO ui_chat_suggestion (question, sort_order) VALUES (?, ?)", clean.get(i), (i + 1) * 10);
        }
        return list();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
