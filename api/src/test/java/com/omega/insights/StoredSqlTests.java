package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Runs the SQL kept in the database itself, which the compiler cannot check: every record view (header and sections)
 * and every widget builder source with each of its fields. Every widget's own SQL is run by
 * OmegaInsightsApiApplicationTests.everyWidgetReturnsDataAndDetails. A renamed table or column shows up here as a
 * failing view or field, named in the message.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class StoredSqlTests {

    /** A record to open in each record view. A new record view needs an entry here. */
    private static final Map<String, String> SAMPLE_ID_QUERY = Map.of(
            "customer", "SELECT MIN(customer_id) FROM oi_customer",
            "account", "SELECT MIN(account_id) FROM oi_account",
            "instrument", "SELECT MIN(instrument_id) FROM oi_instrument");

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ObjectMapper json;

    @Test
    void everyRecordViewOpensWithAllItsSections() throws Exception {
        List<String> views = jdbc.queryForList("SELECT code FROM ui_record_view ORDER BY code", String.class);
        assertThat(views).isNotEmpty();
        assertThat(SAMPLE_ID_QUERY.keySet()).as("record views with a sample record in this test")
                .containsAll(views);

        List<String> failures = new ArrayList<>();
        for (String view : views) {
            String id = jdbc.queryForObject(SAMPLE_ID_QUERY.get(view), String.class);
            MvcResult r = mvc.perform(get("/api/records/{view}/{id}", view, id)).andReturn();
            if (r.getResponse().getStatus() != 200) {
                failures.add(view + "/" + id + ": HTTP " + r.getResponse().getStatus() + " "
                        + r.getResponse().getContentAsString());
                continue;
            }
            JsonNode body = json.readTree(r.getResponse().getContentAsString());
            int expected = jdbc.queryForObject("SELECT COUNT(*) FROM ui_record_view_section WHERE view_code = ?",
                    Integer.class, view);
            if (body.get("sections").size() != expected) {
                failures.add(view + ": " + body.get("sections").size() + " sections, expected " + expected);
            }
            for (JsonNode s : body.get("sections")) {
                if (!s.path("data").path("kind").isString()) {
                    failures.add(view + " section '" + s.path("title").asString() + "' has no data");
                }
            }
        }
        assertThat(failures).isEmpty();
    }

    @Test
    void everyBuilderSourceAndFieldRuns() throws Exception {
        JsonNode options = read(mvc.perform(get("/api/widget-builder/options")).andReturn());
        assertThat(options.get("sources").size()).isPositive();

        List<String> failures = new ArrayList<>();
        for (JsonNode source : options.get("sources")) {
            String code = source.get("code").asString();
            List<String> columns = new ArrayList<>();
            for (JsonNode f : source.get("fields")) columns.add(f.get("name").asString());

            // All fields as a table: every column of the source's view must exist.
            preview(failures, code + " (all fields as a table)",
                    Map.of("source", code, "visual", "table", "tableColumns", columns, "limit", 5), "table");

            for (JsonNode f : source.get("fields")) {
                String field = f.get("name").asString();
                String what = code + "." + field + " (" + f.get("role").asString() + ")";
                switch (f.get("role").asString()) {
                    case "dimension" -> preview(failures, what,
                            Map.of("source", code, "visual", "bar", "aggregate", "count", "groupField", field),
                            "category");
                    case "measure" -> preview(failures, what,
                            Map.of("source", code, "visual", "kpi", "aggregate", "sum", "measureField", field), "kpi");
                    case "date" -> preview(failures, what,
                            Map.of("source", code, "visual", "line", "aggregate", "count", "dateField", field),
                            "series");
                    default -> { } // attributes are table columns only, run above
                }
            }
        }
        assertThat(failures).isEmpty();
    }

    private void preview(List<String> failures, String what, Map<String, Object> spec, String kind) throws Exception {
        MvcResult r = mvc.perform(post("/api/widget-builder/preview").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(spec))).andReturn();
        if (r.getResponse().getStatus() != 200) {
            failures.add(what + ": HTTP " + r.getResponse().getStatus() + " " + r.getResponse().getContentAsString());
            return;
        }
        String got = read(r).path("data").path("kind").asString();
        if (!kind.equals(got)) failures.add(what + ": data kind " + got + ", expected " + kind);
    }

    private JsonNode read(MvcResult r) throws Exception {
        return json.readTree(r.getResponse().getContentAsString());
    }
}
