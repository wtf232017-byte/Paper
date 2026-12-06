package com.papercollider.dto;

import com.papercollider.model.TensionType;
import com.papercollider.model.VariableNode.Role;
import java.util.List;
import java.util.Set;

public record GraphState(long workspaceId, List<Node> nodes, List<TensionSummary.Claim> edges,
                         List<TensionSummary.Pair> tensions, List<String> availableScopeTags,
                         long undoCount, List<Log> recentLogs) {
    public record Node(long id, String name, Role role, Double posX, Double posY,
                       int claimCount, Set<TensionType> tensionTypes) {}
    public record Log(long id, String actionType, String summary, String createdAt) {}
}
