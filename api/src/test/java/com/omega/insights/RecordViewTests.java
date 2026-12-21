package com.omega.insights;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
class RecordViewTests {

    @Autowired
    MockMvc mvc;

    @Test
    void customerViewHasProfileAccountsAllocationAndHoldings() throws Exception {
        mvc.perform(get("/api/records/customer/CUS-0001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entity").value("Customer"))
                .andExpect(jsonPath("$.subtitle").value("CUS-0001"))
                .andExpect(jsonPath("$.title").isString())
                .andExpect(jsonPath("$.fields[0].key").value("segment"))
                .andExpect(jsonPath("$.record.segment").isString())
                .andExpect(jsonPath("$.sections[0].title").value("Accounts"))
                .andExpect(jsonPath("$.sections[0].data.kind").value("table"))
                .andExpect(jsonPath("$.sections[0].data.rows[*].customerId").value(hasItem("CUS-0001")))
                .andExpect(jsonPath("$.sections[0].data.columns[0].link.view").value("account"))
                .andExpect(jsonPath("$.sections[1].visual").value("donut"))
                .andExpect(jsonPath("$.sections[1].data.items").isNotEmpty())
                .andExpect(jsonPath("$.sections[3].data.rows.length()").value(10));
    }

    @Test
    void accountViewLinksBackToItsCustomer() throws Exception {
        mvc.perform(get("/api/records/account/ACC-00002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("ACC-00002"))
                .andExpect(jsonPath("$.fields[0].link.view").value("customer"))
                .andExpect(jsonPath("$.fields[0].link.key").value("customerId"))
                .andExpect(jsonPath("$.record.customerId").value("CUS-0001"))
                .andExpect(jsonPath("$.sections[2].data.rows[*].accountId").value(hasItem("ACC-00002")));
    }

    @Test
    void unknownRecordsAnswer404() throws Exception {
        mvc.perform(get("/api/records/customer/NOPE")).andExpect(status().isNotFound());
        mvc.perform(get("/api/records/planet/CUS-0001")).andExpect(status().isNotFound());
    }

    @Test
    void customerAndAccountColumnsLinkToTheirViews() throws Exception {
        mvc.perform(get("/api/widgets/top-customers/data"))
                .andExpect(jsonPath("$.columns[0].link.view").value("customer"))
                .andExpect(jsonPath("$.rows[0].customerId").isString());
        mvc.perform(get("/api/widgets/recent-accounts/details"))
                .andExpect(jsonPath("$.columns[?(@.key == 'accountId')].link.view").value(hasItem("account")))
                .andExpect(jsonPath("$.columns[?(@.key == 'customer')].link.key").value(hasItem("customerId")));
        mvc.perform(get("/api/widgets/top-holdings/details"))
                .andExpect(jsonPath("$.rows[0].customerId").isString());
    }

    @Test
    void builderTablesLinkTooAndCarryTheId() throws Exception {
        mvc.perform(post("/api/widget-builder/preview").contentType(MediaType.APPLICATION_JSON).content("""
                        {"source":"accounts","visual":"table","tableColumns":["customer","aum"],"limit":3}"""))
                .andExpect(jsonPath("$.data.columns[0].link.view").value("customer"))
                .andExpect(jsonPath("$.data.rows[0].customerId").isString())
                .andExpect(jsonPath("$.sql").value(org.hamcrest.Matchers.startsWith("SELECT TOP 3 customer, aum, customer_id, account_id ")));
    }

    @Test
    void theIndexPageIsNeverCached() throws Exception {
        mvc.perform(get("/"))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string("Cache-Control", "no-store"));
    }

    @Test
    void customerAndAccountTablesOpenTheirRecordFromAnyRow() throws Exception {
        mvc.perform(get("/api/widgets/top-customers/data"))
                .andExpect(jsonPath("$.rowLink.view").value("customer"))
                .andExpect(jsonPath("$.rowLink.key").value("customerId"));
        mvc.perform(get("/api/widgets/customers-by-segment/details").param("category", "HNW"))
                .andExpect(jsonPath("$.rowLink.view").value("customer"));
        mvc.perform(get("/api/widgets/recent-accounts/data"))
                .andExpect(jsonPath("$.rowLink.view").value("account"))
                .andExpect(jsonPath("$.rowLink.key").value("accountId"))
                .andExpect(jsonPath("$.columns[?(@.key == 'customer')].link.view").value(hasItem("customer")));
        mvc.perform(get("/api/widgets/accounts-by-type/details")).andExpect(jsonPath("$.rowLink.view").value("account"));
        mvc.perform(get("/api/records/customer/CUS-0001"))
                .andExpect(jsonPath("$.sections[0].data.rowLink.view").value("account"));
        mvc.perform(get("/api/widgets/top-holdings/details")).andExpect(jsonPath("$.rowLink").doesNotExist());
        mvc.perform(post("/api/widget-builder/preview").contentType(MediaType.APPLICATION_JSON).content("""
                        {"source":"accounts","visual":"table","tableColumns":["status","aum"],"limit":3}"""))
                .andExpect(jsonPath("$.data.rowLink.view").value("account"))
                .andExpect(jsonPath("$.data.rows[0].accountId").isString());
        mvc.perform(post("/api/widget-builder/preview").contentType(MediaType.APPLICATION_JSON).content("""
                        {"source":"customers","visual":"table","tableColumns":["segment","aum"],"limit":3}"""))
                .andExpect(jsonPath("$.data.rowLink.view").value("customer"))
                .andExpect(jsonPath("$.data.rows[0].customerId").isString());
    }

    @Test
    void instrumentViewAndItsLinks() throws Exception {
        mvc.perform(get("/api/records/instrument/INS-001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entity").value("Instrument"))
                .andExpect(jsonPath("$.title").isString())
                .andExpect(jsonPath("$.subtitle").isString())
                .andExpect(jsonPath("$.fields[0].key").value("assetClass"))
                .andExpect(jsonPath("$.sections[0].title").value("Positions"))
                .andExpect(jsonPath("$.sections[0].data.rows[*].instrumentId").value(hasItem("INS-001")))
                .andExpect(jsonPath("$.sections[0].data.columns[0].link.view").value("customer"))
                .andExpect(jsonPath("$.sections[1].visual").value("donut"));
        for (String widget : new String[] {"top-holdings", "price-movers"}) {
            mvc.perform(get("/api/widgets/{id}/data", widget))
                    .andExpect(jsonPath("$.rowLink.view").value("instrument"))
                    .andExpect(jsonPath("$.rows[0].instrumentId").isString());
        }
        mvc.perform(get("/api/widgets/top-holdings/details"))
                .andExpect(jsonPath("$.rowLink").doesNotExist())
                .andExpect(jsonPath("$.columns[?(@.key == 'instrument')].link.view").value(hasItem("instrument")))
                .andExpect(jsonPath("$.rows[0].instrumentId").isString());
        mvc.perform(post("/api/widget-builder/preview").contentType(MediaType.APPLICATION_JSON).content("""
                        {"source":"instruments","visual":"table","tableColumns":["ticker","exposure"],"limit":3}"""))
                .andExpect(jsonPath("$.data.rowLink.view").value("instrument"))
                .andExpect(jsonPath("$.data.rows[0].instrumentId").isString());
    }
}
