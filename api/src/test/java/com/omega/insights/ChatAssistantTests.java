package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** The chat assistant with your own AI endpoint configured: a stand-in HTTP server here. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class ChatAssistantTests {

    private static final AtomicReference<String> REPLY = new AtomicReference<>();
    private static final AtomicReference<Integer> REPLY_STATUS = new AtomicReference<>(200);
    private static final AtomicReference<String> RECEIVED = new AtomicReference<>();
    private static final AtomicReference<String> AUTHORIZATION = new AtomicReference<>();
    private static final HttpServer AI = start();

    private static HttpServer start() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/ask", exchange -> {
                RECEIVED.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                AUTHORIZATION.set(exchange.getRequestHeaders().getFirst("Authorization"));
                byte[] body = REPLY.get().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(REPLY_STATUS.get(), body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void assistant(DynamicPropertyRegistry registry) {
        registry.add("omega.chat.assistant.url", () -> "http://127.0.0.1:" + AI.getAddress().getPort() + "/ask");
        registry.add("omega.chat.assistant.api-key", () -> "test-key");
    }

    @AfterAll
    static void stop() {
        AI.stop(0);
    }

    @BeforeEach
    void reset() {
        REPLY_STATUS.set(200);
    }

    @Autowired
    MockMvc mvc;

    private ResultActions ask(String message) throws Exception {
        return mvc.perform(post("/api/chat").contentType(MediaType.APPLICATION_JSON)
                .content("{\"message\":\"" + message + "\"}"));
    }

    @Test
    void sendsTheQuestionWithWhatTheDashboardCanShow() throws Exception {
        REPLY.set("""
                {"reply": "These are the HNW customers by country.", "title": "HNW customers",
                 "spec": {"source": "customers", "visual": "bar", "aggregate": "count", "groupField": "country",
                          "filterField": "segment", "filterValue": "HNW"},
                 "somethingElse": 1}""");
        ask("hnw customers per country").andExpect(status().isOk())
                .andExpect(jsonPath("$.answeredBy").value("assistant"))
                .andExpect(jsonPath("$.reply").value("These are the HNW customers by country."))
                .andExpect(jsonPath("$.result.title").value("HNW customers"))
                .andExpect(jsonPath("$.result.data.kind").value("category"));
        assertThat(RECEIVED.get()).contains("\"question\":\"hnw customers per country\"",
                "\"instructions\"", "\"id\":\"customers-by-segment\"", "\"code\":\"holdings\"", "\"HNW\"");
        assertThat(AUTHORIZATION.get()).isEqualTo("Bearer test-key");
    }

    @Test
    void anExistingWidgetCanBeNamed() throws Exception {
        REPLY.set("{\"widgetId\": \"total-aum\"}");
        ask("how much money do we manage")
                .andExpect(jsonPath("$.answeredBy").value("assistant"))
                .andExpect(jsonPath("$.result.widgetId").value("total-aum"))
                .andExpect(jsonPath("$.reply").value(containsString("Total AUM")));
    }

    @Test
    void aSpecTheBuilderRefusesFallsBackToTheMatcher() throws Exception {
        REPLY.set("""
                {"spec": {"source": "customers", "visual": "kpi", "aggregate": "count",
                          "filterField": "segment", "filterValue": "x'; DROP TABLE oi_customer; --"}}""");
        ask("how many HNW customers")
                .andExpect(jsonPath("$.answeredBy").value("matcher"))
                .andExpect(jsonPath("$.result.spec.filterValue").value("HNW"));
    }

    @Test
    void aFailingEndpointFallsBackToTheMatcher() throws Exception {
        REPLY.set("{\"error\": \"overloaded\"}");
        REPLY_STATUS.set(503);
        ask("customers by segment")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answeredBy").value("matcher"))
                .andExpect(jsonPath("$.result.widgetId").value("customers-by-segment"));
    }

    @Test
    void aTextOnlyReplyIsShownWithoutAResult() throws Exception {
        REPLY.set("{\"reply\": \"Hello! Ask me about your customers.\"}");
        ask("hello")
                .andExpect(jsonPath("$.answeredBy").value("assistant"))
                .andExpect(jsonPath("$.reply").value("Hello! Ask me about your customers."))
                .andExpect(jsonPath("$.result").doesNotExist());
    }
}
