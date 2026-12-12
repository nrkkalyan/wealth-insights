package com.omega.insights.builder;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The widget builder. Like switching widgets on and off, it is only available where widget admin is on. */
@RestController
@RequestMapping("/api/widget-builder")
public class WidgetBuilderController {

    private final BuilderService service;
    private final boolean adminEnabled;

    public WidgetBuilderController(BuilderService service,
                                   @Value("${omega.widgets.admin-enabled:false}") boolean adminEnabled) {
        this.service = service;
        this.adminEnabled = adminEnabled;
    }

    /** Sources with their fields, aggregates and visuals. */
    @GetMapping("/options")
    public BuilderOptions options() {
        requireAdmin();
        return service.options();
    }

    /** The values a filter on a dimension can take. */
    @GetMapping("/sources/{source}/values")
    public List<String> values(@PathVariable String source, @RequestParam String field) {
        requireAdmin();
        return service.values(source, field);
    }

    /** What a widget built from this spec would show, without saving it. */
    @PostMapping("/preview")
    public BuilderService.Preview preview(@RequestBody WidgetSpec spec) {
        requireAdmin();
        return service.preview(spec);
    }

    @GetMapping("/widgets")
    public List<CustomWidget> list() {
        requireAdmin();
        return service.list();
    }

    @PostMapping("/widgets")
    @ResponseStatus(HttpStatus.CREATED)
    public CustomWidget create(@Valid @RequestBody CustomWidget widget) {
        requireAdmin();
        return service.create(widget);
    }

    @PutMapping("/widgets/{id}")
    public CustomWidget update(@PathVariable String id, @Valid @RequestBody CustomWidget widget) {
        requireAdmin();
        return service.update(id, widget);
    }

    @DeleteMapping("/widgets/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        requireAdmin();
        service.delete(id);
    }

    /** A Liquibase changeset that adds this widget to another environment, switched off. */
    @GetMapping(value = "/widgets/{id}/changeset", produces = MediaType.TEXT_PLAIN_VALUE)
    public String changeset(@PathVariable String id) {
        requireAdmin();
        return service.changeset(id);
    }

    private void requireAdmin() {
        if (!adminEnabled) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "The widget builder is off here (omega.widgets.admin-enabled=false)");
        }
    }
}
