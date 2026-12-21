package com.omega.insights;

import static com.omega.insights.AsAdmin.signedInAs;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** Which visuals suit which widget, a user's own choice ("Show as"), and the same rules in the editor and builder. */
@SpringBootTest(properties = "omega.test.database=omega_visual_test")
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class VisualChoiceTests {

    private static final String USER = "u-jordan";

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private List<String> visualsOf(String widgetId) throws Exception {
        for (JsonNode w : read(mvc.perform(get("/api/widgets")))) {
            if (w.get("id").asString().equals(widgetId)) {
                List<String> codes = new ArrayList<>();
                w.get("visuals").forEach(v -> codes.add(v.asString()));
                return codes;
            }
        }
        throw new AssertionError("No widget " + widgetId);
    }

    @Test
    void eachWidgetListsOnlyTheVisualsThatSuitIt() throws Exception {
        assertThat(visualsOf("customers-by-segment"))
                .containsExactly("bar", "hbar", "lollipop", "donut", "pie", "treemap", "waffle", "pareto");
        // Customers count in every sector they hold, so these counts are not parts of a whole.
        assertThat(visualsOf("customers-by-sector")).containsExactly("bar", "hbar", "lollipop");
        assertThat(visualsOf("aum-trend")).containsExactly("line", "area", "step");
        // Only KPIs with two or more status bands, and values that cannot be negative, get a scale.
        assertThat(visualsOf("concentration-risk")).containsExactly("kpi", "gauge", "bullet");
        assertThat(visualsOf("unrealized-pnl")).containsExactly("kpi");
        assertThat(visualsOf("total-aum")).containsExactly("kpi");
        assertThat(visualsOf("top-customers")).containsExactly("table");

        mvc.perform(get("/api/widget-visuals"))
                .andExpect(jsonPath("$[?(@.code == 'pie')].maxItems").value(hasItem(8)))
                .andExpect(jsonPath("$[?(@.code == 'pie')].partOfWhole").value(hasItem(true)))
                .andExpect(jsonPath("$[?(@.code == 'gauge')].needsStatusBands").value(hasItem(true)));
        mvc.perform(get("/api/widgets/concentration-risk/data"))
                .andExpect(jsonPath("$.bands.length()").value(3))
                .andExpect(jsonPath("$.bands[1].fromValue").value(1));
    }

    private ObjectNode dashboard() throws Exception {
        return (ObjectNode) read(mvc.perform(get("/api/users/" + USER + "/dashboard").with(signedInAs(USER)))
                .andExpect(status().isOk()));
    }

    /** The dashboard with one more instance of widgetId, shown as visual. */
    private ObjectNode withWidget(ObjectNode dash, String instanceId, String widgetId, String visual) {
        ObjectNode w = ((ArrayNode) dash.get("widgets")).addObject().put("instanceId", instanceId)
                .put("widgetId", widgetId);
        if (visual != null) w.put("visual", visual);
        ((ArrayNode) dash.get("layout")).addObject().put("i", instanceId).put("x", 0).put("y", 100).put("w", 4)
                .put("h", 8);
        return dash;
    }

    private ResultActions save(ObjectNode dash) throws Exception {
        return mvc.perform(put("/api/users/" + USER + "/dashboard").with(signedInAs(USER))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dash)));
    }

    @Test
    void aUserShowsAWidgetAsAnotherSuitableVisual() throws Exception {
        save(withWidget(dashboard(), "seg-pie", "customers-by-segment", "pie")).andExpect(status().isOk());
        mvc.perform(get("/api/users/" + USER + "/dashboard").with(signedInAs(USER)))
                .andExpect(jsonPath("$.widgets[?(@.instanceId == 'seg-pie')].visual").value(hasItem("pie")));

        // The widget's own visual is stored as no choice at all.
        save(withWidget(dashboard(), "seg-own", "customers-by-segment", "donut")).andExpect(status().isOk());
        assertThat(chosenVisual("seg-own")).isNull();

        save(withWidget(dashboard(), "sector-pie", "customers-by-sector", "pie"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("parts of a whole")));
        save(withWidget(dashboard(), "aum-gauge", "total-aum", "gauge"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("status bands")));
        save(withWidget(dashboard(), "seg-line", "customers-by-segment", "line"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("series data")));
        save(withWidget(dashboard(), "seg-x", "customers-by-segment", "no-such-visual"))
                .andExpect(status().isBadRequest());
    }

    /** The visual the user chose for an instance on their dashboard, or null for the widget's own. */
    private String chosenVisual(String instanceId) throws Exception {
        for (JsonNode w : dashboard().get("widgets")) {
            if (w.get("instanceId").asString().equals(instanceId)) {
                JsonNode v = w.get("visual");
                return v == null || v.isNull() ? null : v.asString();
            }
        }
        throw new AssertionError("No instance " + instanceId);
    }

    private ObjectNode edited(String widgetId) throws Exception {
        return (ObjectNode) read(mvc.perform(get("/api/widget-editor/widgets/" + widgetId)));
    }

    private ResultActions saveEdit(String widgetId, ObjectNode w) throws Exception {
        return mvc.perform(put("/api/widget-editor/widgets/" + widgetId).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(w)));
    }

    @Test
    void theEditorAndBuilderOfferTheSameRules() throws Exception {
        assertThat(edited("customers-by-sector").get("additive").asBoolean()).isFalse();
        saveEdit("customers-by-sector", edited("customers-by-sector").put("visual", "pie"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("parts of a whole")));
        saveEdit("customers-by-risk", edited("customers-by-risk").put("visual", "line"))
                .andExpect(status().isBadRequest());
        saveEdit("aum-trend", edited("aum-trend").put("visual", "area")).andExpect(status().isOk());

        // A user who chose a visual that no longer suits the widget gets the widget's own visual back.
        save(withWidget(dashboard(), "risk-pie", "customers-by-risk", "pie")).andExpect(status().isOk());
        saveEdit("customers-by-risk", edited("customers-by-risk").put("additive", false)).andExpect(status().isOk());
        assertThat(chosenVisual("risk-pie")).isNull();

        mvc.perform(get("/api/widget-builder/options"))
                .andExpect(jsonPath("$.visuals[?(@.code == 'gauge')]").isEmpty())
                .andExpect(jsonPath("$.aggregates[?(@.code == 'avg')].additive").value(hasItem(false)));
        postPreview("""
                {"source":"customers","visual":"pie","aggregate":"count","groupField":"segment"}""")
                .andExpect(status().isOk());
        postPreview("""
                {"source":"customers","visual":"pie","aggregate":"avg","measureField":"aum","groupField":"segment"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("parts of a whole")));
        postPreview("""
                {"source":"customers","visual":"gauge","aggregate":"count"}""")
                .andExpect(status().isBadRequest());
    }

    private ResultActions postPreview(String spec) throws Exception {
        return mvc.perform(post("/api/widget-builder/preview").contentType(MediaType.APPLICATION_JSON).content(spec));
    }
}
