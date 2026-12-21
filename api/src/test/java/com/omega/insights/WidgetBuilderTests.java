package com.omega.insights;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class WidgetBuilderTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    org.springframework.jdbc.core.JdbcTemplate jdbc;

    private org.springframework.test.web.servlet.ResultActions postJson(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void offersSourcesFieldsAndAggregatesFromTheDatabase() throws Exception {
        mvc.perform(get("/api/widget-builder/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sources[0].code").value("customers"))
                .andExpect(jsonPath("$.sources[0].fields[?(@.name == 'segment')].role").value(hasItem("dimension")))
                .andExpect(jsonPath("$.aggregates[0].code").value("count"))
                .andExpect(jsonPath("$.visuals[0].code").value("kpi"));
        mvc.perform(get("/api/widget-builder/sources/customers/values").param("field", "segment"))
                .andExpect(jsonPath("$").value(hasItem("HNW")));
    }

    @Test
    void previewsEachKindOfWidget() throws Exception {
        postJson("/api/widget-builder/preview", """
                {"source":"customers","visual":"kpi","aggregate":"count"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.kind").value("kpi"))
                .andExpect(jsonPath("$.data.value").value(60))
                .andExpect(jsonPath("$.data.caption").value("60 customers"));
        postJson("/api/widget-builder/preview", """
                {"source":"customers","visual":"kpi","aggregate":"count","filterField":"segment","filterValue":"HNW"}""")
                .andExpect(jsonPath("$.sql").value(containsString("= N'HNW'")));
        postJson("/api/widget-builder/preview", """
                {"source":"holdings","visual":"bar","aggregate":"sum","measureField":"market_value",
                 "groupField":"asset_class","limit":3}""")
                .andExpect(jsonPath("$.data.kind").value("category"))
                .andExpect(jsonPath("$.data.format").value("currency"))
                .andExpect(jsonPath("$.data.items.length()").value(3));
        postJson("/api/widget-builder/preview", """
                {"source":"accounts","visual":"line","aggregate":"count","dateField":"opened_date","limit":6}""")
                .andExpect(jsonPath("$.data.kind").value("series"))
                .andExpect(jsonPath("$.data.points.length()").value(6));
        postJson("/api/widget-builder/preview", """
                {"source":"instruments","visual":"table","tableColumns":["ticker","exposure"],
                 "sortField":"exposure","sortDesc":true,"limit":5}""")
                .andExpect(jsonPath("$.data.kind").value("table"))
                .andExpect(jsonPath("$.data.columns[1].key").value("exposure"))
                .andExpect(jsonPath("$.data.rows.length()").value(5));
    }

    @Test
    void groupsAndFiltersHoldingsBySector() throws Exception {
        mvc.perform(get("/api/widget-builder/sources/holdings/values").param("field", "sector"))
                .andExpect(jsonPath("$").value(hasItem("Technology")));
        postJson("/api/widget-builder/preview", """
                {"source":"holdings","visual":"hbar","aggregate":"sum","measureField":"market_value",
                 "groupField":"sector"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.kind").value("category"))
                .andExpect(jsonPath("$.data.items[*].label").value(hasItem("Technology")))
                .andExpect(jsonPath("$.sql").value(containsString("GROUP BY sector")));
        postJson("/api/widget-builder/preview", """
                {"source":"holdings","visual":"treemap","aggregate":"sum","measureField":"market_value",
                 "groupField":"sector"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.kind").value("category"))
                .andExpect(jsonPath("$.data.items[*].label").value(hasItem("Technology")));
        postJson("/api/widget-builder/preview", """
                {"source":"holdings","visual":"table","tableColumns":["customer","ticker","sector","market_value"],
                 "filterField":"sector","filterValue":"Energy","sortField":"market_value","limit":5}""")
                .andExpect(jsonPath("$.data.columns[2].key").value("sector"))
                .andExpect(jsonPath("$.data.rows[0].sector").value("Energy"));
    }

    @Test
    void rejectsAnythingNotOfferedByTheOptionTables() throws Exception {
        postJson("/api/widget-builder/preview", """
                {"source":"customers","visual":"bar","aggregate":"count","groupField":"name; DROP TABLE ui_widget"}""")
                .andExpect(status().isBadRequest());
        postJson("/api/widget-builder/preview", """
                {"source":"customers","visual":"kpi","aggregate":"count","filterField":"segment",
                 "filterValue":"x' OR '1'='1"}""")
                .andExpect(status().isBadRequest());
        postJson("/api/widget-builder/preview", """
                {"source":"customers","visual":"kpi","aggregate":"sum","measureField":"segment"}""")
                .andExpect(status().isBadRequest());
        postJson("/api/widget-builder/preview", """
                {"source":"app_user","visual":"kpi","aggregate":"count"}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void createsEditsExportsAndDeletesACustomWidget() throws Exception {
        String body = """
                {"title":"HNW customers by country","description":"Where our HNW customers live.","enabled":true,
                 "spec":{"source":"customers","visual":"donut","aggregate":"count","groupField":"country",
                         "filterField":"segment","filterValue":"HNW"}}""";
        postJson("/api/widget-builder/widgets", body)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("custom-hnw-customers-by-country"));
        String id = "custom-hnw-customers-by-country";
        try {
            mvc.perform(get("/api/widgets"))
                    .andExpect(jsonPath("$[?(@.id == '" + id + "')].custom").value(hasItem(true)));
            mvc.perform(get("/api/widgets/{id}/data", id)).andExpect(jsonPath("$.kind").value("category"));
            mvc.perform(get("/api/widgets/{id}/details", id))
                    .andExpect(jsonPath("$.rows[*].segment").value(not(hasItem("Mass Affluent"))));

            // Same title again gets its own id.
            postJson("/api/widget-builder/widgets", body)
                    .andExpect(jsonPath("$.id").value(id + "-2"));
            mvc.perform(delete("/api/widget-builder/widgets/{id}", id + "-2")).andExpect(status().isNoContent());

            mvc.perform(put("/api/widget-builder/widgets/{id}", id).contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"title":"HNW customers","description":"All of them.","enabled":true,
                                     "spec":{"source":"customers","visual":"table","tableColumns":["name","aum"],
                                             "sortField":"aum","filterField":"segment","filterValue":"HNW"}}"""))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.spec.tableColumns[1]").value("aum"));
            mvc.perform(get("/api/widgets/{id}/data", id))
                    .andExpect(jsonPath("$.kind").value("table"))
                    .andExpect(jsonPath("$.columns[1].header").value("AUM"));

            mvc.perform(get("/api/widget-builder/widgets/{id}/changeset", id))
                    .andExpect(content().string(containsString("--changeset omega-insights:widget-" + id)))
                    .andExpect(content().string(containsString("INSERT INTO ui_column_set_column")));

            mvc.perform(put("/api/widget-builder/widgets/{id}", "customer-count").contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isNotFound());
        } finally {
            mvc.perform(delete("/api/widget-builder/widgets/{id}", id)).andExpect(status().isNoContent());
        }
        mvc.perform(get("/api/widgets/{id}/data", id)).andExpect(status().isNotFound());
    }

    @Test
    void theExportedChangesetRecreatesTheWidgetSwitchedOff() throws Exception {
        String id = postJson("/api/widget-builder/widgets", """
                {"title":"It's top instruments","description":"Biggest exposures.","enabled":true,
                 "spec":{"source":"instruments","visual":"table","tableColumns":["ticker","name","exposure"],
                         "sortField":"exposure","limit":5}}""")
                .andReturn().getResponse().getContentAsString().replaceAll(".*\"id\":\"([^\"]+)\".*", "$1");
        String changeset = mvc.perform(get("/api/widget-builder/widgets/{id}/changeset", id))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(delete("/api/widget-builder/widgets/{id}", id)).andExpect(status().isNoContent());
        try {
            // Run it the way Liquibase runs a formatted SQL changeset: statements end with ';' at a line end.
            String body = changeset.lines().filter(l -> !l.startsWith("--")).collect(java.util.stream.Collectors.joining("\n"));
            for (String statement : body.split(";\\s*\n")) {
                if (!statement.isBlank()) jdbc.execute(statement.strip().replaceAll(";$", ""));
            }
            org.assertj.core.api.Assertions.assertThat(
                    jdbc.queryForObject("SELECT enabled FROM ui_widget WHERE widget_id = ?", Boolean.class, id)).isFalse();
            mvc.perform(put("/api/widgets/{id}/enabled", id).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"enabled\":true}"))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/widgets/{id}/data", id))
                    .andExpect(jsonPath("$.rows.length()").value(5))
                    .andExpect(jsonPath("$.columns[2].format").value("currency"));
        } finally {
            mvc.perform(delete("/api/widget-builder/widgets/{id}", id));
        }
    }
}
