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
 * The dashboard's chat assistant. Asking, and reading the suggested questions and the vocabulary, are open to every
 * signed-in user (the assistant only runs queries the widget builder writes); changing the suggestions or the
 * vocabulary is for admins, where widget admin is on.
 */
@RestController
public class ChatController {

    public record ChatRequest(@NotBlank @Size(max = 500) String message) {}

    public record SuggestionsRequest(@NotNull List<String> questions) {}

    public record VocabularyRequest(@NotNull List<ChatVocabularyService.SourceChange> sources) {}

    private final ChatService service;
    private final ChatSuggestionService suggestions;
    private final ChatVocabularyService vocabulary;
    private final WidgetAdminAccess access;

    public ChatController(ChatService service, ChatSuggestionService suggestions, ChatVocabularyService vocabulary,
                          WidgetAdminAccess access) {
        this.service = service;
        this.suggestions = suggestions;
        this.vocabulary = vocabulary;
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

    /** Every source and field of the widget builder, with the other words the assistant understands for it. */
    @GetMapping("/api/chat/vocabulary")
    public List<ChatVocabularyService.Source> vocabulary() {
        return vocabulary.list();
    }

    /** Sets the other words of the sources and fields listed; returns the whole vocabulary. Admins only. */
    @PutMapping("/api/chat/vocabulary")
    public List<ChatVocabularyService.Source> updateVocabulary(@Valid @RequestBody VocabularyRequest request) {
        access.require();
        return vocabulary.update(request.sources());
    }
}
