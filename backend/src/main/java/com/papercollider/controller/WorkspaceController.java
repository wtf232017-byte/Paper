package com.papercollider.controller;

import com.papercollider.model.Workspace;
import com.papercollider.service.WorkspaceService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/workspaces")
public class WorkspaceController {
    private final WorkspaceService service;

    public WorkspaceController(WorkspaceService service) {
        this.service = service;
    }

    @GetMapping
    public List<Workspace> list() {
        return service.list();
    }

    @PostMapping
    public Workspace create(@RequestBody Workspace workspace) {
        return service.create(workspace.getName(), workspace.getDescription());
    }

    @PostMapping("/{id}/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@PathVariable long id) {
        service.reset(id);
    }
}
