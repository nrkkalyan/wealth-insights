package com.omega.insights.chat;

import com.omega.insights.access.WidgetAdminAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * The dashboard's chat assistant. Asking and reading the suggested questions are open to every signed-in user (the
 * assistant only runs queries the widget builder writes); changing the suggestions is for admins, where widget admin
 * is on.
 */
@RestController
public class ChatController {

    public record ChatRequest(@NotBlank @Size(max = 500) String message) {}

    public record SuggestionsRequest(@NotNull List<String> questions) {}

    private final ChatService service;
    private final ChatSuggestionService suggestions;
    private final WidgetAdminAccess access;

    public ChatController(ChatService service, ChatSuggestionService suggestions, WidgetAdminAccess access) {
        this.service = service;
        this.suggestions = suggestions;
        this.access = access;
    }

    @PostMapping("/api/chat")
    public ChatAnswer ask(@Valid @RequestBody ChatRequest request) {
        return service.answer(request.message().trim());
    }

    /** The suggested questions, in the order they are shown. */
    @GetMapping("/api/chat/suggestions")
    public List<String> suggestions() {
        return suggestions.list();
    }

    /** Replaces the suggested questions with these, in this order. Admins only, where widget admin is on. */
    @PutMapping("/api/chat/suggestions")
    public List<String> replaceSuggestions(@Valid @RequestBody SuggestionsRequest request) {
        access.require();
        return suggestions.replace(request.questions());
    }
}
