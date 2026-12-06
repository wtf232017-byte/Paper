package com.papercollider.model;

public record VariableNode(long id, long workspaceId, String name, Role role, Double posX, Double posY) {
    public enum Role { INDEPENDENT, DEPENDENT }
}
