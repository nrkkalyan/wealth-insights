package com.omega.insights.widget;

import com.omega.insights.access.WidgetAdminAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class WidgetController {

    private final WidgetCatalog catalog;
    private final WidgetService service;
    private final WidgetAdminAccess access;

    public WidgetController(WidgetCatalog catalog, WidgetService service, WidgetAdminAccess access) {
        this.catalog = catalog;
        this.service = service;
        this.access = access;
    }

    /**
     * The catalog: metadata of the enabled widgets, in display order.
     * With all=true, disabled widgets are included too (for switching them on); admins only, where widget admin is on.
     */
    @GetMapping("/widgets")
    public List<WidgetDefinition.WidgetMeta> catalog(@RequestParam(defaultValue = "false") boolean all) {
        if (all) requireAdmin();
        return (all ? catalog.all() : catalog.enabled()).stream().map(catalog::meta).toList();
    }

    /** Every visual, with when it suits a widget; each catalog entry lists the visuals that suit it. */
    @GetMapping("/widget-visuals")
    public List<VisualOption> visuals() {
        return catalog.visuals();
    }

    /** The catalog's groups (the entity of each widget), in display order. */
    @GetMapping("/widget-entities")
    public List<String> entities() {
        return catalog.entities();
    }

    @GetMapping("/widgets/{id}/data")
    public WidgetData data(@PathVariable String id) {
        return service.data(id);
    }

    /** Records behind the widget, optionally narrowed to one chart category. */
    @GetMapping("/widgets/{id}/details")
    public DetailSet details(@PathVariable String id, @RequestParam(required = false) String category) {
        return service.details(id, category);
    }

    public record EnabledRequest(@NotNull Boolean enabled) {}

    /** Switches a widget on or off; returns its catalog entry. Admins only, where widget admin is on. */
    @PutMapping("/widgets/{id}/enabled")
    public WidgetDefinition.WidgetMeta setEnabled(@PathVariable String id, @Valid @RequestBody EnabledRequest body) {
        requireAdmin();
        if (!catalog.setEnabled(id, body.enabled())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown widget: " + id);
        }
        return catalog.meta(catalog.find(id).orElseThrow());
    }

    private void requireAdmin() {
        access.require();
    }
}
