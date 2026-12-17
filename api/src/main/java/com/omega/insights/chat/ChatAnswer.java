package com.omega.insights.chat;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.omega.insights.builder.WidgetSpec;
import com.omega.insights.widget.WidgetData;

/**
 * What the chat assistant says to a question.
 *
 * @param reply      the text shown in the chat
 * @param answeredBy who understood the question: "assistant" (the configured AI endpoint) or "matcher" (built in)
 * @param result     what to show on the dashboard; null when the question matched nothing
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ChatAnswer(String reply, String answeredBy, Result result) {

    /**
     * A result to show on the dashboard.
     *
     * @param widgetId an existing catalog widget the question matched (it can be pinned to the dashboard as it is),
     *                 or null when the result was built for the question
     * @param spec     how a built result was made (null for an existing widget); an admin can save it as a widget
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Result(String title, String widgetId, String visual, WidgetData data, WidgetSpec spec) {}
}
