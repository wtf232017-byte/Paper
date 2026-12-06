package com.papercollider.controller;

import com.papercollider.dto.GraphState;
import com.papercollider.service.CurationService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class CurationController {
    private final CurationService curation;

    public CurationController(CurationService curation) {
        this.curation = curation;
    }

    public record Split(long nodeId, String newNodeName, List<Long> moveClaimIds, String renameOriginalNode) {}
    public record Merge(long sourceNodeId, long targetNodeId, String mergedName) {}
    public record Scope(String scopeTags) {}

    @PostMapping("/workspaces/{id}/curation/split")
    public GraphState split(@PathVariable long id, @RequestBody Split input) {
        return curation.splitNode(id, input.nodeId(), input.newNodeName(), input.moveClaimIds(), input.renameOriginalNode());
    }

    @PostMapping("/workspaces/{id}/curation/merge")
    public GraphState merge(@PathVariable long id, @RequestBody Merge input) {
        return curation.mergeNodes(id, input.sourceNodeId(), input.targetNodeId(), input.mergedName());
    }

    @PatchMapping("/claims/{id}/scope")
    public GraphState scope(@PathVariable long id, @RequestBody Scope input) {
        return curation.updateClaimScope(id, input.scopeTags());
    }

    @PostMapping("/workspaces/{id}/curation/undo")
    public GraphState undo(@PathVariable long id) {
        return curation.undo(id);
    }
}
