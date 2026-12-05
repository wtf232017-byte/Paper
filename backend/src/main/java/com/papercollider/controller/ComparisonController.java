package com.papercollider.controller;

import com.papercollider.dto.TensionSummary;
import com.papercollider.service.WorkspaceService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ComparisonController {
    private final WorkspaceService workspaces;

    public ComparisonController(WorkspaceService workspaces) {
        this.workspaces = workspaces;
    }

    @GetMapping("/api/workspaces/{id}/tensions")
    public TensionSummary tensions(@PathVariable long id) {
        return workspaces.tensions(id);
    }
}
