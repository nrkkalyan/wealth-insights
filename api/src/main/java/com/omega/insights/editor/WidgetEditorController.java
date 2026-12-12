package com.omega.insights.editor;

import com.omega.insights.access.WidgetAdminAccess;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The widget editor: changes the widgets that come with the app, SQL included. Like the widget builder it is for
 * admins only, and only where widget admin is on; prod gets the changes as a Liquibase changeset.
 */
@RestController
@RequestMapping("/api/widget-editor")
public class WidgetEditorController {

    private final WidgetEditorService service;
    private final WidgetAdminAccess access;

    public WidgetEditorController(WidgetEditorService service, WidgetAdminAccess access) {
        this.service = service;
        this.access = access;
    }

    /** Record types, visuals and record views to pick from. */
    @GetMapping("/options")
    public EditorOptions options() {
        requireAdmin();
        return service.options();
    }

    @GetMapping("/widgets/{id}")
    public WidgetEdit read(@PathVariable String id) {
        requireAdmin();
        return service.read(id);
    }

    /** What the widget would show with these changes, without saving them. */
    @PostMapping("/preview")
    public EditPreview preview(@RequestBody WidgetEdit widget) {
        requireAdmin();
        return service.preview(widget);
    }

    /** Saves the changes once both queries run and fit the visual and columns. */
    @PutMapping("/widgets/{id}")
    public WidgetEdit save(@PathVariable String id, @Valid @RequestBody WidgetEdit widget) {
        requireAdmin();
        return service.save(id, widget);
    }

    /** A Liquibase changeset that makes the widget the same in another environment. */
    @GetMapping(value = "/widgets/{id}/changeset", produces = MediaType.TEXT_PLAIN_VALUE)
    public String changeset(@PathVariable String id) {
        requireAdmin();
        return service.changeset(id);
    }

    private void requireAdmin() {
        access.require();
    }
}
