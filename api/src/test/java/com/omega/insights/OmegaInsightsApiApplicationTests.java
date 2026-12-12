package com.omega.insights;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static com.omega.insights.AsAdmin.signedInAs;

import com.omega.insights.widget.WidgetCatalog;
import com.omega.insights.widget.WidgetDefinition;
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
class OmegaInsightsApiApplicationTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    WidgetCatalog catalog;

    @Test
    void listsTheCatalog() throws Exception {
        mvc.perform(get("/api/widgets"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(catalog.all().size())))
                .andExpect(jsonPath("$[0].id").value("customer-count"))
                .andExpect(jsonPath("$[0].size.minW").value(2))
                .andExpect(jsonPath("$[0].visualLabel").value("Number"));
    }

    @Test
    void everyWidgetReturnsDataAndDetails() throws Exception {
        for (WidgetDefinition def : catalog.all()) {
            mvc.perform(get("/api/widgets/{id}/data", def.id()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.kind").isString());
            mvc.perform(get("/api/widgets/{id}/details", def.id()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.rows").isNotEmpty());
        }
    }

    @Test
    void kpiComesFromTheSeedData() throws Exception {
        mvc.perform(get("/api/widgets/customer-count/data"))
                .andExpect(jsonPath("$.kind").value("kpi"))
                .andExpect(jsonPath("$.value").value(60))
                .andExpect(jsonPath("$.caption").value(org.hamcrest.Matchers.endsWith(" HNW / UHNW")))
                .andExpect(jsonPath("$.status").doesNotExist());
    }

    @Test
    void kpiStatusComesFromItsBands() throws Exception {
        mvc.perform(get("/api/widgets/concentration-risk/data"))
                .andExpect(jsonPath("$.value").value(10))
                .andExpect(jsonPath("$.status").value("warning"))
                .andExpect(jsonPath("$.statusLabel").value("Review"))
                .andExpect(jsonPath("$.caption").value("portfolios over 50% in one position"));
    }

    @Test
    void listsEntitiesAndPublicSettings() throws Exception {
        mvc.perform(get("/api/widget-entities"))
                .andExpect(jsonPath("$[0]").value("Customer"))
                .andExpect(jsonPath("$", hasSize(5)));
        mvc.perform(get("/api/settings"))
                .andExpect(jsonPath("$['app.name']").value("Omega Insights"))
                .andExpect(jsonPath("$['display.currency']").value("USD"))
                .andExpect(jsonPath("$['risk.concentration-limit']").doesNotExist())
                .andExpect(jsonPath("$['widgets.admin-enabled']").value("true"));
    }

    @Test
    void detailsCanBeFilteredByCategory() throws Exception {
        mvc.perform(get("/api/widgets/customers-by-segment/details").param("category", "UHNW"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Customers · UHNW"))
                .andExpect(jsonPath("$.rows[*].segment").value(org.hamcrest.Matchers.everyItem(
                        org.hamcrest.Matchers.is("UHNW"))));
    }

    @Test
    void unknownWidgetIs404() throws Exception {
        mvc.perform(get("/api/widgets/nope/data")).andExpect(status().isNotFound());
    }

    @Test
    void dashboardStartsFromRoleTemplateAndCanBeSavedAndReset() throws Exception {
        mvc.perform(get("/api/users/u-jordan/dashboard").with(signedInAs("u-jordan")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.widgets", hasSize(6)))
                .andExpect(jsonPath("$.widgets[0].instanceId").value(startsWith("total-aum--")));

        String body = """
                {"widgets":[{"instanceId":"price-movers--abc123","widgetId":"price-movers"}],
                 "layout":[{"i":"price-movers--abc123","x":0,"y":0,"w":6,"h":8}]}
                """;
        mvc.perform(put("/api/users/u-jordan/dashboard").with(signedInAs("u-jordan")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(get("/api/users/u-jordan/dashboard").with(signedInAs("u-jordan")))
                .andExpect(jsonPath("$.widgets", hasSize(1)))
                .andExpect(jsonPath("$.layout[0].w").value(6));

        mvc.perform(delete("/api/users/u-jordan/dashboard").with(signedInAs("u-jordan")))
                .andExpect(jsonPath("$.widgets", hasSize(6)));
    }

    @Test
    void disabledWidgetIsHiddenAndComesBackWhenReEnabled() throws Exception {
        String sam = "/api/users/u-sam/dashboard";
        String samDashboard = mvc.perform(get(sam).with(signedInAs("u-sam"))).andExpect(jsonPath("$.widgets", hasSize(7)))
                .andReturn().getResponse().getContentAsString();
        try {
            mvc.perform(put("/api/widgets/price-movers/enabled").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"enabled\":false}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.enabled").value(false));

            mvc.perform(get("/api/widgets"))
                    .andExpect(jsonPath("$[?(@.id == 'price-movers')]").isEmpty());
            mvc.perform(get("/api/widgets").param("all", "true"))
                    .andExpect(jsonPath("$[?(@.id == 'price-movers')].enabled").value(false));
            mvc.perform(get("/api/widgets/price-movers/data")).andExpect(status().isNotFound());

            // Hidden from the dashboard; saving what the page sees keeps its row for later.
            String visible = mvc.perform(get(sam).with(signedInAs("u-sam"))).andExpect(jsonPath("$.widgets", hasSize(6)))
                    .andReturn().getResponse().getContentAsString();
            mvc.perform(put(sam).with(signedInAs("u-sam")).contentType(MediaType.APPLICATION_JSON).content(visible))
                    .andExpect(status().isOk());

            String withDisabled = """
                    {"widgets":[{"instanceId":"price-movers--zz1","widgetId":"price-movers"}],
                     "layout":[{"i":"price-movers--zz1","x":0,"y":0,"w":6,"h":8}]}
                    """;
            mvc.perform(put(sam).with(signedInAs("u-sam")).contentType(MediaType.APPLICATION_JSON).content(withDisabled))
                    .andExpect(status().isBadRequest());
        } finally {
            mvc.perform(put("/api/widgets/price-movers/enabled").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"enabled\":true}")).andExpect(status().isOk());
        }
        mvc.perform(get(sam).with(signedInAs("u-sam"))).andExpect(jsonPath("$.widgets", hasSize(7)));
        mvc.perform(put(sam).with(signedInAs("u-sam")).contentType(MediaType.APPLICATION_JSON).content(samDashboard))
                .andExpect(status().isOk());
    }

    @Test
    void savingAnUnknownWidgetIsRejected() throws Exception {
        String body = """
                {"widgets":[{"instanceId":"x--1","widgetId":"nope"}],"layout":[{"i":"x--1","x":0,"y":0,"w":3,"h":3}]}
                """;
        mvc.perform(put("/api/users/u-sam/dashboard").with(signedInAs("u-sam")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }
}
