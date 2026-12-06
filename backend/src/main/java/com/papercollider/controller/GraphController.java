package com.papercollider.controller;

import com.papercollider.dto.GraphState;
import com.papercollider.service.GraphService;
import org.springframework.web.bind.annotation.*;

@RestController
public class GraphController {
    private final GraphService graph;

    public GraphController(GraphService graph) {
        this.graph = graph;
    }

    @GetMapping("/api/workspaces/{id}/graph")
    public GraphState getGraph(@PathVariable long id) {
        return graph.getGraph(id);
    }
}
