package com.omega.insights;

import static com.omega.insights.AsAdmin.signedInAs;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** A user's screens: named dashboards, each with its own widgets, that they add, rename, order and delete. */
@SpringBootTest(properties = "omega.test.database=omega_screen_test")
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class ScreenTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private ResultActions as(String user, MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.with(signedInAs(user)));
    }

    private ResultActions send(String user, MockHttpServletRequestBuilder request, String body) throws Exception {
        return as(user, request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private long create(String user, String name) throws Exception {
        String body = name == null ? "{}" : "{\"name\":\"" + name + "\"}";
        return read(send(user, post("/api/users/" + user + "/screens"), body).andExpect(status().isCreated()))
                .get("id").asLong();
    }

    private List<String> names(String user) throws Exception {
        List<String> names = new ArrayList<>();
        read(as(user, get("/api/users/" + user + "/screens"))).forEach(s -> names.add(s.get("name").asString()));
        return names;
    }

    @Test
    void theFirstScreenHoldsTheRoleWidgetsAndNewScreensStartEmpty() throws Exception {
        String user = "u-sam";
        JsonNode screens = read(as(user, get("/api/users/" + user + "/screens")).andExpect(status().isOk()));
        assertThat(screens.size()).isEqualTo(1);
        assertThat(screens.get(0).get("name").asString()).isEqualTo("My dashboard");
        long first = screens.get(0).get("id").asLong();
        as(user, get("/api/users/" + user + "/screens/" + first + "/dashboard"))
                .andExpect(jsonPath("$.widgets.length()").value(org.hamcrest.Matchers.greaterThan(0)));
        // The old endpoint is the first screen.
        as(user, get("/api/users/" + user + "/dashboard"))
                .andExpect(jsonPath("$.widgets[0].instanceId").value(
                        read(as(user, get("/api/users/" + user + "/screens/" + first + "/dashboard")))
                                .get("widgets").get(0).get("instanceId").asString()));

        long accounts = create(user, "  Accounts   only ");
        assertThat(names(user)).containsExactly("My dashboard", "Accounts only");
        as(user, get("/api/users/" + user + "/screens/" + accounts + "/dashboard"))
                .andExpect(jsonPath("$.widgets.length()").value(0));
    }

    @Test
    void eachScreenKeepsItsOwnWidgets() throws Exception {
        String user = "u-jordan";
        long one = create(user, "Screen one");
        long two = create(user, "Screen two");
        send(user, put("/api/users/" + user + "/screens/" + one + "/dashboard"), """
                {"widgets":[{"instanceId":"total-aum--a1","widgetId":"total-aum"},
                            {"instanceId":"active-accounts--a2","widgetId":"active-accounts"}],
                 "layout":[{"i":"total-aum--a1","x":0,"y":0,"w":3,"h":2},
                           {"i":"active-accounts--a2","x":3,"y":0,"w":3,"h":2}]}
                """).andExpect(status().isOk());
        send(user, put("/api/users/" + user + "/screens/" + two + "/dashboard"), """
                {"widgets":[{"instanceId":"total-aum--b1","widgetId":"total-aum"}],
                 "layout":[{"i":"total-aum--b1","x":4,"y":1,"w":4,"h":2}]}
                """).andExpect(status().isOk());

        as(user, get("/api/users/" + user + "/screens/" + one + "/dashboard"))
                .andExpect(jsonPath("$.widgets.length()").value(2))
                .andExpect(jsonPath("$.layout[0].x").value(0));
        as(user, get("/api/users/" + user + "/screens/" + two + "/dashboard"))
                .andExpect(jsonPath("$.widgets.length()").value(1))
                .andExpect(jsonPath("$.layout[0].x").value(4));

        // An instance id already used on another screen is refused.
        send(user, put("/api/users/" + user + "/screens/" + two + "/dashboard"), """
                {"widgets":[{"instanceId":"total-aum--a1","widgetId":"total-aum"}],
                 "layout":[{"i":"total-aum--a1","x":0,"y":0,"w":3,"h":2}]}
                """).andExpect(status().isBadRequest());

        // Reset fills only this screen with the role's widgets.
        as(user, delete("/api/users/" + user + "/screens/" + two + "/dashboard")).andExpect(status().isOk());
        as(user, get("/api/users/" + user + "/screens/" + one + "/dashboard"))
                .andExpect(jsonPath("$.widgets.length()").value(2));

        // Deleting a screen deletes its widgets and leaves the others.
        as(user, delete("/api/users/" + user + "/screens/" + two)).andExpect(status().isOk());
        assertThat(names(user)).doesNotContain("Screen two").contains("Screen one");
        as(user, get("/api/users/" + user + "/screens/" + two + "/dashboard")).andExpect(status().isNotFound());
    }

    @Test
    void screensAreRenamedAndOrdered() throws Exception {
        String user = "u-admin";
        names(user);
        long a = create(user, null);
        long b = create(user, null);
        List<String> before = names(user);
        assertThat(before.subList(before.size() - 2, before.size())).allMatch(n -> n.startsWith("Screen "));

        send(user, put("/api/users/" + user + "/screens/" + a), "{\"name\":\"Accounts\"}")
                .andExpect(jsonPath("$.name").value("Accounts"));
        // Only a change of case of its own name is not a clash.
        send(user, put("/api/users/" + user + "/screens/" + a), "{\"name\":\"ACCOUNTS\"}")
                .andExpect(status().isOk());
        send(user, put("/api/users/" + user + "/screens/" + b), "{\"name\":\"accounts\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("already have a screen called accounts")));
        send(user, put("/api/users/" + user + "/screens/" + b), "{\"name\":\"   \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Give the screen a name")));
        send(user, put("/api/users/" + user + "/screens/" + b), "{\"name\":\"" + "x".repeat(41) + "\"}")
                .andExpect(status().isBadRequest());

        List<Long> ids = new ArrayList<>();
        read(as(user, get("/api/users/" + user + "/screens"))).forEach(s -> ids.add(s.get("id").asLong()));
        List<Long> reversed = new ArrayList<>(ids.reversed());
        send(user, put("/api/users/" + user + "/screens"), json.writeValueAsString(
                java.util.Map.of("screenIds", reversed))).andExpect(status().isOk());
        List<Long> after = new ArrayList<>();
        read(as(user, get("/api/users/" + user + "/screens"))).forEach(s -> after.add(s.get("id").asLong()));
        assertThat(after).isEqualTo(reversed);
        // The order must list every screen once.
        send(user, put("/api/users/" + user + "/screens"), json.writeValueAsString(
                java.util.Map.of("screenIds", reversed.subList(1, reversed.size())))).andExpect(status().isBadRequest());

        // Every screen but the last can be deleted.
        for (int i = 0; i < after.size() - 1; i++) {
            as(user, delete("/api/users/" + user + "/screens/" + after.get(i))).andExpect(status().isOk());
        }
        as(user, delete("/api/users/" + user + "/screens/" + after.getLast()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("last screen")));
    }

    @Test
    void someoneElsesScreensAreNotFound() throws Exception {
        long alexScreen = create("u-alex", "Mine");
        // Signed in as Sam, Alex's screens are not Sam's to see or change, whichever path is used.
        as("u-sam", get("/api/users/u-alex/screens")).andExpect(status().isForbidden());
        as("u-sam", get("/api/users/u-sam/screens/" + alexScreen + "/dashboard")).andExpect(status().isNotFound());
        send("u-sam", put("/api/users/u-sam/screens/" + alexScreen), "{\"name\":\"Taken\"}")
                .andExpect(status().isNotFound());
        as("u-sam", delete("/api/users/u-sam/screens/" + alexScreen)).andExpect(status().isNotFound());
        assertThat(names("u-alex")).contains("Mine");
    }
}
