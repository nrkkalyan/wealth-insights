package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.containsStringIgnoringCase;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Arrays;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** The widget editor changes seeded widgets, so it gets a database of its own. */
@SpringBootTest(properties = "omega.test.database=omega_editor_test")
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class WidgetEditorTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ObjectMapper json;

    private ObjectNode widget(String id) throws Exception {
        String body = mvc.perform(get("/api/widget-editor/widgets/" + id)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return (ObjectNode) json.readTree(body);
    }

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req,
                               ObjectNode body) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)));
    }

    @Test
    void offersOptionsAndReadsAWidgetWithItsSql() throws Exception {
        mvc.perform(get("/api/widget-editor/options"))
                .andExpect(jsonPath("$.entities").value(hasItem("Customer")))
                .andExpect(jsonPath("$.visuals[?(@.code == 'donut')].dataKind").value(hasItem("category")))
                .andExpect(jsonPath("$.recordViews[?(@.code == 'customer')].entity").value(hasItem("Customer")));
        mvc.perform(get("/api/widget-editor/widgets/top-customers"))
                .andExpect(jsonPath("$.custom").value(false))
                .andExpect(jsonPath("$.visual").value("table"))
                .andExpect(jsonPath("$.dataQuery").value(containsString("oi_v_customer_row")))
                .andExpect(jsonPath("$.tableRowLink.view").value("customer"))
                .andExpect(jsonPath("$.detailColumns[0].key").exists());
        mvc.perform(get("/api/widget-editor/widgets/unrealized-pnl"))
                .andExpect(jsonPath("$.statusBands[1].status").value("good"));
        mvc.perform(get("/api/widget-editor/widgets/nope")).andExpect(status().isNotFound());
    }

    @Test
    void previewsBothQueriesAndReportsEachProblemOnItsOwn() throws Exception {
        ObjectNode w = widget("customers-by-segment");
        send(post("/api/widget-editor/preview"), w)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.kind").value("category"))
                .andExpect(jsonPath("$.dataError").value(nullValue()))
                .andExpect(jsonPath("$.detail.rows.length()").value(50))
                .andExpect(jsonPath("$.detailRowCount").value(60));

        w.put("dataQuery", "SELECT segment, COUNT(*) FROM no_such_table GROUP BY segment");
        send(post("/api/widget-editor/preview"), w)
                .andExpect(jsonPath("$.data").value(nullValue()))
                .andExpect(jsonPath("$.dataError").value(containsStringIgnoringCase("no_such_table")))
                .andExpect(jsonPath("$.detail.rows.length()").value(50));

        w.put("dataQuery", "SELECT name, segment FROM oi_customer");
        send(post("/api/widget-editor/preview"), w)
                .andExpect(jsonPath("$.dataError").value(containsString("a label and a number")));

        w.put("dataQuery", "DELETE FROM ui_widget");
        send(post("/api/widget-editor/preview"), w)
                .andExpect(jsonPath("$.dataError").value(containsString("must start with SELECT")));
        w.put("dataQuery", "SELECT 1, 2; DELETE FROM ui_widget");
        send(post("/api/widget-editor/preview"), w)
                .andExpect(jsonPath("$.dataError").value(containsString("single statement")));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ui_widget", Integer.class)).isGreaterThan(10);
    }

    @Test
    void savesAWidgetAndKeepsSharedColumnSetsAsTheyWere() throws Exception {
        String sharedBefore = columns("top-customers");
        ObjectNode w = widget("top-customers");
        w.put("title", "Top 5 customers");
        w.put("dataQuery", "SELECT TOP 5 * FROM oi_v_customer_row ORDER BY aum DESC, customer_id");
        ArrayNode cols = (ArrayNode) w.get("tableColumns");
        while (cols.size() > 2) cols.remove(cols.size() - 1);
        ((ObjectNode) w.get("size")).put("minW", 5);

        // A dashboard that shows the widget (its first load comes from the role's defaults).
        mvc.perform(get("/api/users/" + firstUser() + "/dashboard").with(AsAdmin.signedInAs(firstUser())))
                .andExpect(status().isOk());

        send(put("/api/widget-editor/widgets/top-customers"), w)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Top 5 customers"))
                .andExpect(jsonPath("$.tableColumns.length()").value(2))
                .andExpect(jsonPath("$.tableRowLink.view").value("customer"));

        assertThat(jdbc.queryForObject("SELECT table_column_set FROM ui_widget WHERE widget_id = 'top-customers'",
                String.class)).isEqualTo("widget-top-customers-table");
        assertThat(columns("top-customers")).isEqualTo(sharedBefore);
        mvc.perform(get("/api/widgets/top-customers/data"))
                .andExpect(jsonPath("$.columns.length()").value(2))
                .andExpect(jsonPath("$.rows.length()").value(5));
        // No dashboard may show it narrower than its new minimum width.
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM app_dashboard_widget WHERE widget_id = 'top-customers'",
                Integer.class)).isPositive();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM app_dashboard_widget WHERE widget_id = 'top-customers' AND w < 5", Integer.class))
                .isZero();

        // The changeset brings the same state elsewhere; applied here, where that state already is, it changes nothing.
        String changeset = mvc.perform(get("/api/widget-editor/widgets/top-customers/changeset"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(changeset).startsWith("--liquibase formatted sql")
                .contains("--changeset omega-insights:widget-top-customers-edit-")
                .contains("'widget-top-customers-table'")
                .contains("--rollback not required");
        String statements = Arrays.stream(changeset.split("\n")).filter(l -> !l.startsWith("--"))
                .collect(Collectors.joining("\n"));
        for (String sql : statements.split(";\n")) {
            if (!sql.isBlank()) jdbc.execute(sql);
        }
        mvc.perform(get("/api/widget-editor/widgets/top-customers"))
                .andExpect(jsonPath("$.title").value("Top 5 customers"))
                .andExpect(jsonPath("$.tableColumns.length()").value(2));
    }

    @Test
    void savesStatusBandsAndAChangedVisual() throws Exception {
        ObjectNode w = widget("customer-count");
        ArrayNode bands = w.putArray("statusBands");
        bands.addObject().putNull("fromValue").put("status", "warning").put("label", "Few");
        bands.addObject().put("fromValue", 50).put("status", "good").put("label", "Many");
        send(put("/api/widget-editor/widgets/customer-count"), w).andExpect(status().isOk());
        mvc.perform(get("/api/widgets/customer-count/data"))
                .andExpect(jsonPath("$.status").value("good"))
                .andExpect(jsonPath("$.statusLabel").value("Many"));

        ObjectNode bar = widget("customers-by-risk");
        bar.put("visual", "hbar");
        send(put("/api/widget-editor/widgets/customers-by-risk"), bar).andExpect(status().isOk());
        mvc.perform(get("/api/widgets")).andExpect(jsonPath("$[?(@.id == 'customers-by-risk')].visual")
                .value(hasItem("hbar")));
    }

    /** Text columns are NVARCHAR and SQL literals N'...': text in any script survives a save, a query and an export. */
    @Test
    void keepsTextInEveryScript() throws Exception {
        // Characters from the seed data, stored in queries.
        mvc.perform(get("/api/widgets/active-accounts/data"))
                .andExpect(jsonPath("$.caption").value(containsString(" dormant · ")));
        mvc.perform(get("/api/widgets/unrealized-pnl/data"))
                .andExpect(jsonPath("$.caption").value(org.hamcrest.Matchers.matchesPattern("[+−][0-9.]+% on cost")));

        String title = "Konton · Λογαριασμοί · 账户 · حسابات 📈";
        String caption = "Grüße — 日本語 ✓";
        ObjectNode w = widget("active-accounts");
        w.put("title", title);
        w.put("dataQuery", "SELECT COUNT(*), N'" + caption + "' FROM oi_account");
        send(put("/api/widget-editor/widgets/active-accounts"), w)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value(title));
        assertThat(jdbc.queryForObject("SELECT title FROM ui_widget WHERE widget_id = 'active-accounts'", String.class))
                .isEqualTo(title);
        mvc.perform(get("/api/widgets/active-accounts/data")).andExpect(jsonPath("$.caption").value(caption));

        // The exported changeset carries the text too.
        String changeset = mvc.perform(get("/api/widget-editor/widgets/active-accounts/changeset"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        jdbc.update("UPDATE ui_widget SET title = 'x', data_query = 'SELECT 0' WHERE widget_id = 'active-accounts'");
        String statements = Arrays.stream(changeset.split("\n")).filter(l -> !l.startsWith("--"))
                .collect(Collectors.joining("\n"));
        for (String sql : statements.split(";\n")) {
            if (!sql.isBlank()) jdbc.execute(sql);
        }
        mvc.perform(get("/api/widget-editor/widgets/active-accounts")).andExpect(jsonPath("$.title").value(title));
        mvc.perform(get("/api/widgets/active-accounts/data")).andExpect(jsonPath("$.caption").value(caption));
    }

    @Test
    void formatsAndStatusesComeFromTheirTables() throws Exception {
        mvc.perform(get("/api/widget-editor/options"))
                .andExpect(jsonPath("$.formats[0].code").value("currency"))
                .andExpect(jsonPath("$.formats[?(@.code == 'signedCurrency')].label").value(hasItem("Currency, with sign")))
                .andExpect(jsonPath("$.statuses[*].code").value(org.hamcrest.Matchers.contains("good", "warning", "critical")));

        ObjectNode w = widget("customer-count");
        w.put("valueFormat", "roman");
        send(put("/api/widget-editor/widgets/customer-count"), w).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("number format")));
        w = widget("customer-count");
        w.putArray("statusBands").addObject().putNull("fromValue").put("status", "purple").put("label", "Odd");
        send(put("/api/widget-editor/widgets/customer-count"), w).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("good, warning, critical")));
        // The database refuses codes that are not in the lists, whatever writes them.
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.update(
                "UPDATE ui_widget SET value_format = 'roman' WHERE widget_id = 'customer-count'"))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    }

    @Test
    void anyCategoryWidgetCanBecomeATreemap() throws Exception {
        mvc.perform(get("/api/widget-editor/options"))
                .andExpect(jsonPath("$.visuals[?(@.code == 'treemap')].dataKind").value(hasItem("category")));

        ObjectNode w = widget("exposure-by-sector");
        w.put("visual", "treemap");
        send(post("/api/widget-editor/preview"), w).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.kind").value("category"));
        send(put("/api/widget-editor/widgets/exposure-by-sector"), w).andExpect(status().isOk());
        mvc.perform(get("/api/widgets"))
                .andExpect(jsonPath("$[?(@.id == 'exposure-by-sector')].visual").value(hasItem("treemap")))
                .andExpect(jsonPath("$[?(@.id == 'exposure-by-sector')].visualLabel").value(hasItem("Treemap")));
        mvc.perform(get("/api/widgets/exposure-by-sector/data")).andExpect(jsonPath("$.kind").value("category"));
    }

    @Test
    void refusesWidgetsThatWouldNotWork() throws Exception {
        ObjectNode w = widget("customers-by-segment");
        w.put("dataQuery", "SELECT name FROM oi_customer");
        send(put("/api/widget-editor/widgets/customers-by-segment"), w)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Widget query")));

        w = widget("customers-by-segment");
        ((ObjectNode) w.get("detailColumns").get(0)).put("key", "noSuchColumn");
        send(put("/api/widget-editor/widgets/customers-by-segment"), w)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("noSuchColumn")));

        w = widget("customers-by-segment");
        ((ObjectNode) w.get("size")).put("minW", 9).put("w", 4);
        send(put("/api/widget-editor/widgets/customers-by-segment"), w).andExpect(status().isBadRequest());

        w = widget("customers-by-segment");
        w.put("title", "");
        send(put("/api/widget-editor/widgets/customers-by-segment"), w).andExpect(status().isBadRequest());

        assertThat(jdbc.queryForObject("SELECT title FROM ui_widget WHERE widget_id = 'customers-by-segment'",
                String.class)).isEqualTo("Customers by segment");
    }

    @Test
    void leavesWidgetsMadeWithTheBuilderToTheBuilder() throws Exception {
        String body = mvc.perform(post("/api/widget-builder/widgets").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Editor test","description":"d","enabled":true,
                                 "spec":{"source":"customers","visual":"kpi","aggregate":"count"}}"""))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(body).get("id").asString();
        ObjectNode w = widget(id);
        assertThat(w.get("custom").asBoolean()).isTrue();
        send(put("/api/widget-editor/widgets/" + id), w).andExpect(status().isConflict());
    }

    private String firstUser() {
        return jdbc.queryForObject(
                "SELECT TOP 1 d.user_id FROM app_user_default_widget d WHERE d.widget_id = 'top-customers'",
                String.class);
    }

    private String columns(String setId) {
        return String.join("|", jdbc.queryForList(
                "SELECT CONCAT(column_key, ':', header) FROM ui_column_set_column WHERE column_set_id = ? ORDER BY position",
                String.class, setId));
    }
}
