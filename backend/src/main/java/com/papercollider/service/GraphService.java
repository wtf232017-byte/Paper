package com.papercollider.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.papercollider.dto.GraphState;
import com.papercollider.dto.TensionSummary;
import com.papercollider.mapper.*;
import com.papercollider.model.*;
import com.papercollider.model.VariableNode.Role;
import com.papercollider.validator.ClaimValidator.ValidatedClaim;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class GraphService {
    private final JdbcTemplate jdbc;
    private final WorkspaceMapper workspaces;
    private final PaperMapper papers;
    private final EmpiricalClaimMapper claims;
    private final EvidenceSpanMapper spans;
    private final ComparisonService comparison;

    public GraphService(JdbcTemplate jdbc, WorkspaceMapper workspaces, PaperMapper papers, EmpiricalClaimMapper claims,
                        EvidenceSpanMapper spans, ComparisonService comparison) {
        this.jdbc = jdbc;
        this.workspaces = workspaces;
        this.papers = papers;
        this.claims = claims;
        this.spans = spans;
        this.comparison = comparison;
    }

    List<VariableNode> nodes(long workspaceId) {
        return jdbc.query("SELECT * FROM variable_nodes WHERE workspace_id=? ORDER BY id",
                DataClassRowMapper.newInstance(VariableNode.class), workspaceId);
    }

    long createNode(long workspaceId, String name, Role role) {
        jdbc.update("INSERT INTO variable_nodes(workspace_id,name,role) VALUES (?,?,?)", workspaceId, name, role.name());
        // 调用方的事务保证此查询与 INSERT 使用同一 SQLite 连接。
        return jdbc.queryForObject("SELECT last_insert_rowid()", Long.class);
    }

    void assignNodes(EmpiricalClaim claim, Long source, Long target) {
        long wid = claim.getWorkspaceId();
        String metric = StringUtils.hasText(claim.getMetric()) ? claim.getMetric().strip() : "未指定指标";
        List<VariableNode> available = nodes(wid);
        claim.setSourceNodeId(resolveNode(wid, available, source, Role.INDEPENDENT, "研究干预/自变量"));
        claim.setTargetNodeId(resolveNode(wid, available, target, Role.DEPENDENT, metric));
    }

    private long resolveNode(long wid, List<VariableNode> available, Long id, Role role, String name) {
        for (VariableNode node : available) {
            if (node.role() != role) continue;
            if (id != null) {
                if (node.id() == id) return node.id();
            } else if (role == Role.INDEPENDENT || name.equals(node.name())) {
                return node.id();
            }
        }
        if (id != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "节点必须属于当前课题且角色匹配");
        return createNode(wid, name, role);
    }

    void clearForReset(long wid) {
        jdbc.update("DELETE FROM gap_cards WHERE workspace_id=?", wid);
        jdbc.update("DELETE FROM curation_logs WHERE workspace_id=?", wid);
        jdbc.update("DELETE FROM tension_pairs WHERE workspace_id=?", wid);
        jdbc.update("DELETE FROM empirical_claims WHERE workspace_id=?", wid);
        jdbc.update("DELETE FROM variable_nodes WHERE workspace_id=?", wid);
    }

    private List<EmpiricalClaim> claims(long wid) {
        return claims.selectList(new QueryWrapper<EmpiricalClaim>().eq("workspace_id", wid).orderByAsc("id"));
    }

    @Transactional
    public int appendValidated(long workspaceId, Map<Long, List<ValidatedClaim>> byPaper) {
        var existing = claims(workspaceId);
        List<VariableNode> available = new ArrayList<>(nodes(workspaceId));
        for (var entry : byPaper.entrySet()) {
            Paper paper = papers.selectById(entry.getKey());
            if (paper == null || paper.getWorkspaceId() != workspaceId)
                throw new IllegalStateException("分析期间论文已变更");
            for (var c : entry.getValue()) {
                boolean duplicate = existing.stream().anyMatch(row -> Objects.equals(row.getEvidenceSpanId(), c.evidenceSpanId())
                        && row.getMetric().equals(c.metric()) && row.getEffectText().equals(c.effectText())
                        && row.getDirection().equals(c.direction().name()) && Objects.equals(row.getScopeTags(), c.scopeTags()));
                if (duplicate) continue;
                var row = new EmpiricalClaim(workspaceId, paper.getId(), c.metric(), c.effectText(), c.direction().name(), c.scopeTags());
                row.setEvidenceSpanId(c.evidenceSpanId());
                String target = StringUtils.hasText(c.dependentVariable()) ? c.dependentVariable() : c.metric();
                row.setSourceNodeId(namedNode(workspaceId, available, Role.INDEPENDENT, c.independentVariable(), "研究干预/自变量"));
                row.setTargetNodeId(namedNode(workspaceId, available, Role.DEPENDENT, target, "未指定指标"));
                claims.insert(row);
                existing.add(row);
            }
        }
        recomputeTensions(workspaceId);
        return jdbc.queryForObject("SELECT COUNT(*) FROM tension_pairs WHERE workspace_id=?", Integer.class, workspaceId);
    }

    private long namedNode(long wid, List<VariableNode> available, Role role, String value, String fallback) {
        String name = StringUtils.hasText(value) ? value.strip() : fallback;
        for (var node : available) if (node.role() == role && name.equals(node.name())) return node.id();
        long id = createNode(wid, name, role);
        available.add(new VariableNode(id, wid, name, role, null, null));
        return id;
    }

    @Transactional
    public void recomputeTensions(long workspaceId) {
        jdbc.update("DELETE FROM tension_pairs WHERE workspace_id=?", workspaceId);
        insertPairs(workspaceId, claims(workspaceId));
    }

    private void insertPairs(long wid, List<EmpiricalClaim> rows) {
        for (int i = 0; i < rows.size(); i++) {
            EmpiricalClaim a = rows.get(i);
            for (int j = i + 1; j < rows.size(); j++) {
                EmpiricalClaim b = rows.get(j);
                if (a.getPaperId().equals(b.getPaperId())) continue;
                if (a.getTargetNodeId() != null && b.getTargetNodeId() != null
                        && !a.getTargetNodeId().equals(b.getTargetNodeId())) continue;
                var result = comparison.compare(a, b);
                jdbc.update("""
                        INSERT INTO tension_pairs(workspace_id,claim_a_id,claim_b_id,tension_type,reason,scope_differs)
                        VALUES (?,?,?,?,?,?)
                        """, wid, a.getId(), b.getId(), result.type().name(), result.reason(), result.scopeDiffers() ? 1 : 0);
            }
        }
    }

    @Transactional
    public TensionSummary tensions(long wid) {
        if (workspaces.selectById(wid) == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "课题不存在");
        List<EmpiricalClaim> rows = claims(wid);
        Map<Long, Paper> paperById = new HashMap<>();
        for (Paper paper : papers.selectList(new QueryWrapper<Paper>().eq("workspace_id", wid))) {
            paperById.put(paper.getId(), paper);
        }
        Map<Long, EvidenceSpan> evidence = new HashMap<>();
        List<Long> spanIds = rows.stream().map(EmpiricalClaim::getEvidenceSpanId).filter(Objects::nonNull).distinct().toList();
        if (!spanIds.isEmpty()) {
            for (EvidenceSpan span : spans.selectByIds(spanIds)) evidence.put(span.getId(), span);
        }
        Map<Long, TensionSummary.Claim> edges = new LinkedHashMap<>();
        Set<String> tags = new LinkedHashSet<>();
        for (EmpiricalClaim row : rows) {
            var edge = TensionSummary.Claim.from(row, paperById.get(row.getPaperId()), evidence.get(row.getEvidenceSpanId()));
            edges.put(row.getId(), edge);
            tags.addAll(edge.scopeList());
        }
        if (rows.stream().map(EmpiricalClaim::getPaperId).distinct().limit(2).count() == 2
                && jdbc.queryForObject("SELECT NOT EXISTS(SELECT 1 FROM tension_pairs WHERE workspace_id=?)", Boolean.class, wid)) {
            insertPairs(wid, rows);
        }
        var pairs = jdbc.query("SELECT * FROM tension_pairs WHERE workspace_id=? ORDER BY claim_a_id,claim_b_id",
                (rs, n) -> new TensionSummary.Pair(edges.get(rs.getLong("claim_a_id")), edges.get(rs.getLong("claim_b_id")),
                        TensionType.valueOf(rs.getString("tension_type")), rs.getString("reason"), rs.getBoolean("scope_differs")), wid);
        return new TensionSummary(wid, List.copyOf(edges.values()), List.copyOf(tags), pairs);
    }

    @Transactional
    public GraphState getGraph(long workspaceId) {
        TensionSummary summary = tensions(workspaceId);
        Map<Long, Integer> counts = new HashMap<>();
        Map<Long, Set<TensionType>> types = new HashMap<>();
        for (var edge : summary.claims()) {
            counts.merge(edge.sourceNodeId(), 1, Integer::sum);
            counts.merge(edge.targetNodeId(), 1, Integer::sum);
        }
        for (var pair : summary.tensions()) {
            for (var edge : List.of(pair.claimA(), pair.claimB())) {
                types.computeIfAbsent(edge.sourceNodeId(), k -> EnumSet.noneOf(TensionType.class)).add(pair.type());
                types.computeIfAbsent(edge.targetNodeId(), k -> EnumSet.noneOf(TensionType.class)).add(pair.type());
            }
        }
        var nodes = nodes(workspaceId).stream().map(n -> new GraphState.Node(n.id(), n.name(), n.role(),
                n.posX(), n.posY(), counts.getOrDefault(n.id(), 0), types.getOrDefault(n.id(), Set.of()))).toList();
        long undoCount = jdbc.queryForObject("SELECT COUNT(*) FROM curation_logs WHERE workspace_id=?", Long.class, workspaceId);
        var logs = jdbc.query("""
                SELECT id,action_type,summary,created_at FROM curation_logs WHERE workspace_id=? ORDER BY id DESC LIMIT 10
                """, DataClassRowMapper.newInstance(GraphState.Log.class), workspaceId);
        return new GraphState(workspaceId, nodes, summary.claims(), summary.tensions(), summary.availableScopeTags(), undoCount, logs);
    }
}
