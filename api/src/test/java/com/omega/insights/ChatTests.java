package com.omega.insights;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** The chat assistant with the built-in matcher (no AI endpoint configured). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class ChatTests {

    @Autowired
    MockMvc mvc;

    private ResultActions ask(String message) throws Exception {
        return mvc.perform(post("/api/chat").contentType(MediaType.APPLICATION_JSON)
                .content("{\"message\":\"" + message + "\"}"));
    }

    @Test
    void aQuestionLikeAWidgetTitleGetsThatWidget() throws Exception {
        ask("Show me customers by segment").andExpect(status().isOk())
                .andExpect(jsonPath("$.answeredBy").value("matcher"))
                .andExpect(jsonPath("$.result.widgetId").value("customers-by-segment"))
                .andExpect(jsonPath("$.result.data.kind").value("category"));
        ask("how many customers do we have")
                .andExpect(jsonPath("$.result.widgetId").value("customer-count"));
        ask("Total AUM").andExpect(jsonPath("$.result.widgetId").value("total-aum"));
    }

    @Test
    void aFilteredQuestionIsBuiltWithTheWidgetBuilder() throws Exception {
        ask("How many HNW customers?")
                .andExpect(jsonPath("$.result.widgetId").doesNotExist())
                .andExpect(jsonPath("$.result.spec.source").value("customers"))
                .andExpect(jsonPath("$.result.spec.aggregate").value("count"))
                .andExpect(jsonPath("$.result.spec.filterField").value("segment"))
                .andExpect(jsonPath("$.result.spec.filterValue").value("HNW"))
                .andExpect(jsonPath("$.result.visual").value("kpi"))
                .andExpect(jsonPath("$.result.data.kind").value("kpi"))
                .andExpect(jsonPath("$.result.title").value(containsString("HNW")));
    }

    @Test
    void groupsByTheFieldNamedAfterBy() throws Exception {
        ask("average AUM per risk profile")
                .andExpect(jsonPath("$.result.spec.source").value("customers"))
                .andExpect(jsonPath("$.result.spec.aggregate").value("avg"))
                .andExpect(jsonPath("$.result.spec.measureField").value("aum"))
                .andExpect(jsonPath("$.result.spec.groupField").value("risk_profile"))
                .andExpect(jsonPath("$.result.data.kind").value("category"));
        ask("number of accounts by status for Pension")
                .andExpect(jsonPath("$.result.spec.source").value("accounts"))
                .andExpect(jsonPath("$.result.spec.groupField").value("status"))
                .andExpect(jsonPath("$.result.spec.filterField").value("account_type"))
                .andExpect(jsonPath("$.result.spec.filterValue").value("Pension"));
        ask("market value breakdown by sector")
                .andExpect(jsonPath("$.result.spec.source").value("holdings"))
                .andExpect(jsonPath("$.result.spec.measureField").value("market_value"))
                .andExpect(jsonPath("$.result.spec.groupField").value("sector"))
                .andExpect(jsonPath("$.result.visual").value("donut"));
    }

    @Test
    void topNIsATable() throws Exception {
        ask("top 5 holdings by market value")
                .andExpect(jsonPath("$.result.spec.source").value("holdings"))
                .andExpect(jsonPath("$.result.visual").value("table"))
                .andExpect(jsonPath("$.result.spec.sortField").value("market_value"))
                .andExpect(jsonPath("$.result.spec.limit").value(5))
                .andExpect(jsonPath("$.result.data.rows.length()").value(5))
                .andExpect(jsonPath("$.result.title").value("Top 5 holdings by market value"));
    }

    @Test
    void monthsMakeATrend() throws Exception {
        ask("accounts opened per month")
                .andExpect(jsonPath("$.result.spec.source").value("accounts"))
                .andExpect(jsonPath("$.result.spec.dateField").value("opened_date"))
                .andExpect(jsonPath("$.result.data.kind").value("series"));
    }

    @Test
    void anUnrelatedQuestionMatchesNothing() throws Exception {
        ask("what is the weather tomorrow")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").doesNotExist())
                .andExpect(jsonPath("$.reply").value(containsString("could not match")));
    }

    @Test
    void businessUsersMayAskToo() throws Exception {
        mvc.perform(post("/api/chat").with(AsAdmin.signedInAs("u-alex")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"AUM by account type\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.data.items[*].label").value(hasItem("Pension")));
    }

    @Test
    void anEmptyQuestionIsRefused() throws Exception {
        ask(" ").andExpect(status().isBadRequest());
    }
}
