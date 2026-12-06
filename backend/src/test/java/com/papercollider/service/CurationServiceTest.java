package com.papercollider.service;

import com.papercollider.dto.GraphState;
import com.papercollider.dto.TensionSummary;
import com.papercollider.model.TensionType;
import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.VariableNode.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Path;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@DirtiesContext
class CurationServiceTest {
    @TempDir static Path temp;
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", () -> "jdbc:sqlite:" + temp.resolve("test.db") + "?foreign_keys=on");
        properties.add("papercollider.upload-dir", () -> temp.resolve("uploads").toString());
    }

    @Autowired WorkspaceService workspaces;
    @Autowired GraphService graph;
    @Autowired PaperService papers;
    @Autowired CurationService curation;
    @Autowired JdbcTemplate jdbc;
    private long wid;
    private GraphState before;
    private TensionSummary.Claim subjective;

    @BeforeEach
    void resetDemo() {
        wid = workspaces.list().get(0).getId();
        workspaces.reset(wid);
        before = graph.getGraph(wid);
        subjective = before.edges().stream().filter(e -> e.metric().equals("主观感知速度")).findFirst().orElseThrow();
    }

    private GraphState split() {
        return curation.splitNode(wid, subjective.targetNodeId(), "主观感知速度", List.of(subjective.id()), "任务完成耗时");
    }

    @Test
    void splittingResolvesMetricMismatchAndUndoRestoresEvidenceAndIds() {
        assertEquals(2, before.nodes().size());
        assertEquals(3, before.edges().size());
        var target = before.nodes().stream().filter(n -> n.role() == Role.DEPENDENT).findFirst().orElseThrow();
        assertEquals(3, target.claimCount());
        assertTrue(target.tensionTypes().containsAll(List.of(TensionType.APPARENT_CONTRADICTION, TensionType.METRIC_MISMATCH)));
        GraphState after = split();
        assertEquals(before.nodes().size() + 1, after.nodes().size());
        assertEquals(List.of(TensionType.APPARENT_CONTRADICTION), after.tensions().stream().map(TensionSummary.Pair::type).toList());
        assertEquals(after.tensions(), workspaces.tensions(wid).tensions());
        var moved = after.edges().stream().filter(e -> e.id() == subjective.id()).findFirst().orElseThrow();
        assertNotEquals(subjective.targetNodeId(), moved.targetNodeId());
        assertEquals(subjective.metric(), moved.metric());
        assertEquals(subjective.effectText(), moved.effectText());
        assertEquals(subjective.direction(), moved.direction());
        assertNotNull(moved.evidenceSpanId());
        assertEquals(subjective.evidenceSpanId(), moved.evidenceSpanId());
        assertEquals(subjective.evidenceBboxes(), moved.evidenceBboxes());
        assertEquals(1, after.undoCount());
        assertEquals(before, curation.undo(wid));
    }

    @Test
    void mergeAndScopeUndoRestoreTheExactPreviousGraph() {
        GraphState split = split();
        long newId = split.edges().stream().filter(e -> e.id() == subjective.id()).findFirst().orElseThrow().targetNodeId();
        GraphState merged = curation.mergeNodes(wid, newId, subjective.targetNodeId(), "合并指标");
        assertEquals(2, merged.nodes().size());
        assertEquals(2, merged.undoCount());
        assertTrue(merged.tensions().stream().anyMatch(t -> t.type() == TensionType.METRIC_MISMATCH));
        GraphState edited = curation.updateClaimScope(subjective.id(), "独立复核");
        assertEquals(3, edited.undoCount());
        assertTrue(edited.availableScopeTags().contains("独立复核"));
        assertEquals(merged, curation.undo(wid));
        assertEquals(split, curation.undo(wid));
        assertEquals(before, curation.undo(wid));
    }

    @Test
    void laterClaimKeepsItsEvidenceAndNodesWhenEarlierEditIsUndone() {
        curation.updateClaimScope(subjective.id(), "人工标签");
        EmpiricalClaim input = new EmpiricalClaim(wid, subjective.paperId(), "新指标", "原始数值", "INCREASE", "条件甲");
        input.setEvidenceSpanId(subjective.evidenceSpanId());
        EmpiricalClaim added = papers.addClaim(subjective.paperId(), input);
        GraphState restored = curation.undo(wid);
        var later = restored.edges().stream().filter(e -> e.id() == added.getId()).findFirst().orElseThrow();
        assertEquals(added.getSourceNodeId(), later.sourceNodeId());
        assertEquals(added.getTargetNodeId(), later.targetNodeId());
        assertEquals(subjective.evidenceSpanId(), later.evidenceSpanId());
        assertEquals(subjective, restored.edges().stream().filter(e -> e.id() == subjective.id()).findFirst().orElseThrow());
        assertEquals(0, restored.undoCount());
    }

    @Test
    void invalidEditsAndFailedRecomputeLeaveNoPartialChanges() {
        assertThrows(ResponseStatusException.class, () -> curation.splitNode(wid, subjective.targetNodeId(),
                "全部迁移", before.edges().stream().map(TensionSummary.Claim::id).toList(), null));
        assertEquals(before, graph.getGraph(wid));
        jdbc.execute("""
                CREATE TEMP TRIGGER fail_pair BEFORE INSERT ON tension_pairs
                BEGIN SELECT RAISE(ABORT,'rollback test'); END
                """);
        try {
            assertThrows(DataAccessException.class, this::split);
        } finally {
            jdbc.execute("DROP TRIGGER fail_pair");
        }
        assertEquals(before, graph.getGraph(wid));
        assertEquals("暂无可撤销的修订记录", assertThrows(ResponseStatusException.class, () -> curation.undo(wid)).getReason());
    }
}
