package com.omega.insights;

import static com.omega.insights.AsAdmin.signedInAs;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The customers-by-sector widget, checked against the holdings themselves. */
@SpringBootTest
@AutoConfigureMockMvc
class CustomersBySectorTests {

    private static final String BUSINESS = "u-alex";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ObjectMapper json;

    private JsonNode getJson(String url) throws Exception {
        String body = mvc.perform(get(url).with(signedInAs(BUSINESS))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body);
    }

    @Test
    void countsTheCustomersHoldingEachSector() throws Exception {
        JsonNode data = getJson("/api/widgets/customers-by-sector/data");
        assertThat(data.get("kind").asString()).isEqualTo("category");
        assertThat(data.get("items").size()).isPositive();

        // Counted straight from the holdings, without the view.
        List<Map<String, Object>> expected = jdbc.queryForList("""
                SELECT i.sector, COUNT(DISTINCT a.customer_id) AS customers
                FROM oi_holding h
                JOIN oi_portfolio p ON p.portfolio_id = h.portfolio_id
                JOIN oi_account a ON a.account_id = p.account_id
                JOIN oi_instrument i ON i.instrument_id = h.instrument_id
                GROUP BY i.sector
                """);
        assertThat(data.get("items").size()).isEqualTo(expected.size());
        for (Map<String, Object> row : expected) {
            JsonNode item = null;
            for (JsonNode i : data.get("items")) {
                if (i.get("label").asString().equals(row.get("SECTOR"))) item = i;
            }
            assertThat(item).as("sector %s", row.get("SECTOR")).isNotNull();
            assertThat(item.get("value").asLong()).isEqualTo(((Number) row.get("CUSTOMERS")).longValue());
        }
    }

    @Test
    void aBarListsItsCustomersWithTheirExposure() throws Exception {
        JsonNode first = getJson("/api/widgets/customers-by-sector/data").get("items").get(0);
        String sector = first.get("label").asString();

        JsonNode details = getJson("/api/widgets/customers-by-sector/details?category="
                + java.net.URLEncoder.encode(sector, java.nio.charset.StandardCharsets.UTF_8));
        assertThat(details.get("title").asString()).isEqualTo("Customers by sector · " + sector);
        assertThat(details.get("rows").size()).isEqualTo(first.get("value").asInt());
        assertThat(details.get("rowLink").get("view").asString()).isEqualTo("customer");
        assertThat(details.get("columns").get(1).get("link").get("key").asString()).isEqualTo("customerId");
        for (JsonNode row : details.get("rows")) {
            assertThat(row.get("sector").asString()).isEqualTo(sector);
            assertThat(row.get("exposure").asDouble()).isPositive();
            assertThat(row.get("share").asDouble()).isBetween(0.0, 100.0);
        }
    }

    @Test
    void eachCustomersSharesAddUpToTheirWholeHoldings() {
        List<Double> totals = jdbc.queryForList(
                "SELECT SUM(share) FROM oi_v_customer_sector_row GROUP BY customer_id", Double.class);
        assertThat(totals).isNotEmpty().allSatisfy(t -> assertThat(t).isBetween(99.5, 100.5));
    }

    @Test
    void itIsInTheCatalogForEveryone() throws Exception {
        mvc.perform(get("/api/widgets").with(signedInAs(BUSINESS)))
                .andExpect(jsonPath("$[?(@.id == 'customers-by-sector')].entity")
                        .value(org.hamcrest.Matchers.hasItem("Customer")));
    }
}
