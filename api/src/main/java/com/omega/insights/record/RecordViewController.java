package com.omega.insights.record;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RecordViewController {

    private final RecordViewService service;

    public RecordViewController(RecordViewService service) {
        this.service = service;
    }

    /** One record in full, e.g. /api/records/customer/CUST-0001 or /api/records/account/ACC-00001. */
    @GetMapping("/api/records/{view}/{id}")
    public RecordView get(@PathVariable String view, @PathVariable String id) {
        return service.get(view, id);
    }
}
