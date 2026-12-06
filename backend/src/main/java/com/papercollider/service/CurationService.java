package com.papercollider.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.papercollider.dto.GraphState;
import com.papercollider.mapper.EmpiricalClaimMapper;
import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.VariableNode;
import com.papercollider.model.VariableNode.Role;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@Service
public class CurationService {
    private final JdbcTemplate jdbc;
    private final GraphService graph;
    private final EmpiricalClaimMapper claims;
    private final ObjectMapper json;

    public CurationService(JdbcTemplate jdbc, GraphService graph, EmpiricalClaimMapper claims, ObjectMapper json) {
        this.jdbc = jdbc;
        this.graph = graph;
        this.claims = claims;
        this.json = json;
    }

    private record Link(long claimId, Long sourceNodeId, Long targetNodeId, String scopeTags) {}
    private record Snapshot(List<VariableNode> nodes, List<Link> claims) {}
    private record Entry(long id, String snapshotJson) {}

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private VariableNode node(long workspaceId, long id) {
        return graph.nodes(workspaceId).stream().filter(n -> n.id() == id).findFirst()
                .orElseThrow(() -> invalid("节点不存在或不属于当前课题"));
    }

    private List<Link> links(long workspaceId) {
        return jdbc.query("""
                SELECT id AS claim_id,source_node_id,target_node_id,scope_tags
                FROM empirical_claims WHERE workspace_id=? ORDER BY id
                """, DataClassRowMapper.newInstance(Link.class), workspaceId);
    }

    private void saveSnapshot(long wid, String action, String summary) {
        Snapshot snapshot = new Snapshot(graph.nodes(wid), links(wid));
        try {
            jdbc.update("""
                    INSERT INTO curation_logs(workspace_id,action_type,summary,snapshot_json,created_at)
                    VALUES (?,?,?,?,?)
                    """, wid, action, summary, json.writeValueAsString(snapshot), Instant.now().toString());
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("无法保存修订快照", ex);
        }
    }

    @Transactional
    public GraphState splitNode(long workspaceId, long nodeId, String newNodeName,
                                List<Long> moveClaimIds, String renameOriginalNode) {
        VariableNode original = node(workspaceId, nodeId);
        if (original.role() != Role.DEPENDENT || !StringUtils.hasText(newNodeName))
            throw invalid("请选择因变量节点并填写新节点名称");
        List<Long> attached = jdbc.queryForList("SELECT id FROM empirical_claims WHERE workspace_id=? AND target_node_id=?",
                Long.class, workspaceId, nodeId);
        if (moveClaimIds == null || moveClaimIds.isEmpty()) throw invalid("请选择要迁移的主张");
        Set<Long> selected = new LinkedHashSet<>(moveClaimIds);
        if (!new HashSet<>(attached).containsAll(selected)) throw invalid("主张必须指向当前课题的原节点");
        if (selected.size() == attached.size()) throw invalid("原节点至少保留 1 条主张");

        saveSnapshot(workspaceId, "SPLIT", "从“" + original.name() + "”拆出“" + newNodeName.strip() + "”");
        long newId = graph.createNode(workspaceId, newNodeName.strip(), Role.DEPENDENT);
        for (long claimId : selected) {
            jdbc.update("UPDATE empirical_claims SET target_node_id=? WHERE id=? AND workspace_id=?", newId, claimId, workspaceId);
        }
        rename(nodeId, renameOriginalNode);
        return recompute(workspaceId);
    }

    @Transactional
    public GraphState mergeNodes(long workspaceId, long sourceNodeId, long targetNodeId, String mergedName) {
        VariableNode source = node(workspaceId, sourceNodeId);
        VariableNode target = node(workspaceId, targetNodeId);
        if (sourceNodeId == targetNodeId || source.role() != target.role()) throw invalid("请选择两个不同且角色相同的节点");
        saveSnapshot(workspaceId, "MERGE", "将“" + source.name() + "”合并到“" + target.name() + "”");
        String column = source.role() == Role.INDEPENDENT ? "source_node_id" : "target_node_id";
        jdbc.update("UPDATE empirical_claims SET " + column + "=? WHERE workspace_id=? AND " + column + "=?",
                targetNodeId, workspaceId, sourceNodeId);
        rename(targetNodeId, mergedName);
        jdbc.update("DELETE FROM variable_nodes WHERE id=?", sourceNodeId);
        return recompute(workspaceId);
    }

    private void rename(long nodeId, String name) {
        if (StringUtils.hasText(name)) jdbc.update("UPDATE variable_nodes SET name=? WHERE id=?", name.strip(), nodeId);
    }

    @Transactional
    public GraphState updateClaimScope(long claimId, String scopeTags) {
        EmpiricalClaim claim = claims.selectById(claimId);
        if (claim == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "主张不存在");
        saveSnapshot(claim.getWorkspaceId(), "UPDATE_SCOPE", "修订主张 #" + claimId + " 的实验条件");
        jdbc.update("UPDATE empirical_claims SET scope_tags=? WHERE id=?", scopeTags, claimId);
        return recompute(claim.getWorkspaceId());
    }

    @Transactional
    public GraphState undo(long workspaceId) {
        var entries = jdbc.query("SELECT id,snapshot_json FROM curation_logs WHERE workspace_id=? ORDER BY id DESC LIMIT 1",
                DataClassRowMapper.newInstance(Entry.class), workspaceId);
        if (entries.isEmpty()) throw invalid("暂无可撤销的修订记录");
        Entry entry = entries.get(0);
        Snapshot snapshot;
        try {
            snapshot = json.readValue(entry.snapshotJson(), Snapshot.class);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("无法读取修订快照", ex);
        }

        // 用户可能在修订之后录入新主张。保留这些主张及其仍在使用的节点。
        Map<Long, Link> restoreLinks = new LinkedHashMap<>();
        for (Link link : snapshot.claims()) restoreLinks.put(link.claimId(), link);
        Set<Long> laterNodes = new HashSet<>();
        for (Link link : links(workspaceId)) {
            if (restoreLinks.putIfAbsent(link.claimId(), link) == null) {
                laterNodes.add(link.sourceNodeId());
                laterNodes.add(link.targetNodeId());
            }
        }
        Map<Long, VariableNode> restoreNodes = new LinkedHashMap<>();
        for (VariableNode n : snapshot.nodes()) restoreNodes.put(n.id(), n);
        for (VariableNode n : graph.nodes(workspaceId)) {
            if (laterNodes.contains(n.id())) restoreNodes.putIfAbsent(n.id(), n);
        }

        jdbc.update("UPDATE empirical_claims SET source_node_id=NULL,target_node_id=NULL WHERE workspace_id=?", workspaceId);
        jdbc.update("DELETE FROM tension_pairs WHERE workspace_id=?", workspaceId);
        jdbc.update("DELETE FROM variable_nodes WHERE workspace_id=?", workspaceId);
        for (VariableNode n : restoreNodes.values()) {
            jdbc.update("INSERT INTO variable_nodes(id,workspace_id,name,role,pos_x,pos_y) VALUES (?,?,?,?,?,?)",
                    n.id(), workspaceId, n.name(), n.role().name(), n.posX(), n.posY());
        }
        for (Link link : restoreLinks.values()) {
            jdbc.update("UPDATE empirical_claims SET source_node_id=?,target_node_id=?,scope_tags=? WHERE id=? AND workspace_id=?",
                    link.sourceNodeId(), link.targetNodeId(), link.scopeTags(), link.claimId(), workspaceId);
        }
        jdbc.update("DELETE FROM curation_logs WHERE id=?", entry.id());
        return recompute(workspaceId);
    }

    private GraphState recompute(long wid) {
        graph.recomputeTensions(wid);
        return graph.getGraph(wid);
    }
}
