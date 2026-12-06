package com.papercollider.gap;

import com.papercollider.dto.TensionSummary.Claim;
import com.papercollider.dto.TensionSummary.Pair;
import com.papercollider.mapper.WorkspaceMapper;
import com.papercollider.model.TensionType;
import com.papercollider.service.GraphService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.format.DateTimeFormatterBuilder;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class GapCardService {
    public record Draft(String title, String researchQuestion, String scopeCondition, String relatedCitations, String suggestedDesign) {}
    public record Card(long id, long workspaceId, String title, String researchQuestion, String scopeCondition,
                       String relatedCitations, String suggestedDesign, String createdAt, String updatedAt) {}
    private static final String DECLARATION = "> 声明：本开题研究问题卡仅代表当前课题文献集留下的待验证研究问题，不代表全领域文献综述结论。";
    private static final DataClassRowMapper<Card> ROW = DataClassRowMapper.newInstance(Card.class);
    private final JdbcTemplate jdbc;
    private final WorkspaceMapper workspaces;
    private final GraphService graph;

    public GapCardService(JdbcTemplate jdbc, WorkspaceMapper workspaces, GraphService graph) {
        this.jdbc = jdbc;
        this.workspaces = workspaces;
        this.graph = graph;
    }

    public Draft draft(long wid, List<String> scopes) {
        var state = graph.getGraph(wid);
        List<String> tags = scopes == null ? List.of() : scopes.stream().filter(StringUtils::hasText).map(String::strip).distinct().toList();
        String condition = tags.isEmpty() ? "全部已收录条件" : String.join("、", tags);
        var matches = state.edges().stream().filter(c -> c.scopeList().containsAll(tags)).toList();
        var ids = matches.stream().map(Claim::id).collect(Collectors.toSet());
        var pairs = state.tensions().stream().filter(p -> ids.contains(p.claimA().id()) && ids.contains(p.claimB().id())).toList();
        long papers = matches.stream().map(Claim::paperId).distinct().count();
        String metrics = matches.stream().map(Claim::metric).filter(StringUtils::hasText).distinct().limit(3).collect(Collectors.joining("、"));
        String measure = metrics.isEmpty() ? "预先定义的测量指标" : metrics;
        String question;
        String design;
        List<Claim> cited = matches;
        if (papers == 0) {
            question = "在“" + condition + "”下，能否通过对照研究取得可核查的效应估计？";
            design = "当前条件未命中主张。先检索或补充符合条件的研究，再预注册指标、干预组与对照组。";
        } else if (papers == 1) {
            question = "在“" + condition + "”下，独立研究能否复现目前单项研究中关于“" + measure + "”的结果？";
            design = "当前仅一篇论文符合条件。采用相同任务与测量口径设置独立对照，记录原始效应与不确定性。";
        } else {
            Optional<Pair> conflict = pairs.stream().filter(p -> p.type() == TensionType.APPARENT_CONTRADICTION
                    || p.type() == TensionType.METRIC_MISMATCH).findFirst();
            if (conflict.isPresent()) {
                var pair = conflict.get();
                cited = List.of(pair.claimA(), pair.claimB());
                String a = pair.claimA().metric(), b = pair.claimB().metric();
                if (pair.type() == TensionType.METRIC_MISMATCH) {
                    question = "在“" + condition + "”下，分别测量“" + a + "”与“" + b + "”会得到怎样的效应估计？";
                    design = "在同一样本内并行记录两种指标，分别报告单位、方向与效应。";
                } else {
                    question = "在“" + condition + "”下，控制实验条件后，“" + a + "”的效应方向是否仍有分歧？";
                    design = "统一指标定义，按实验条件分层，分别比较各组原始效应与置信区间。";
                }
            } else {
                question = "在“" + condition + "”下，使用相同测量方案后，“" + measure + "”的结果能否跨研究复现？";
                design = "对齐干预、对照与指标定义，复核原始引文，对缺少条件或方向的主张补充证据。";
            }
        }
        String citations = cited.stream().map(c -> c.paperTitle() + "（" + c.paperAuthors() + ", " + c.paperYear() + "）"
                        + (c.evidencePageNumber() == null ? "（页码待核查）" : " p." + c.evidencePageNumber()))
                .distinct().collect(Collectors.joining("\n"));
        return new Draft(measure + "的对照研究", question, condition, citations, design);
    }

    private void requireWorkspace(long id) {
        if (workspaces.selectById(id) == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "课题不存在");
    }

    public List<Card> list(long wid) {
        requireWorkspace(wid);
        return jdbc.query("SELECT * FROM gap_cards WHERE workspace_id=? ORDER BY updated_at DESC,id DESC", ROW, wid);
    }

    private Card get(long id) {
        return jdbc.query("SELECT * FROM gap_cards WHERE id=?", ROW, id).stream().findFirst().orElseThrow(GapCardService::missing);
    }

    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND, "开题卡不存在"); }

    private void validate(Draft d) {
        if (d == null || !StringUtils.hasText(d.title()) || !StringUtils.hasText(d.researchQuestion()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "标题与研究问题不能为空");
    }

    private String now() { return new DateTimeFormatterBuilder().appendInstant(9).toFormatter().format(Instant.now()); }

    @Transactional
    public Card create(long wid, Draft d) {
        requireWorkspace(wid);
        validate(d);
        String time = now();
        jdbc.update("""
                INSERT INTO gap_cards(workspace_id,title,research_question,scope_condition,related_citations,suggested_design,created_at,updated_at)
                VALUES (?,?,?,?,?,?,?,?)
                """, wid, d.title(), d.researchQuestion(), d.scopeCondition(), d.relatedCitations(), d.suggestedDesign(), time, time);
        return get(jdbc.queryForObject("SELECT last_insert_rowid()", Long.class));
    }

    @Transactional
    public Card update(long id, Draft d) {
        validate(d);
        int rows = jdbc.update("""
                UPDATE gap_cards SET title=?,research_question=?,scope_condition=?,related_citations=?,suggested_design=?,updated_at=? WHERE id=?
                """, d.title(), d.researchQuestion(), d.scopeCondition(), d.relatedCitations(), d.suggestedDesign(), now(), id);
        if (rows == 0) throw missing();
        return get(id);
    }

    public void delete(long id) {
        if (jdbc.update("DELETE FROM gap_cards WHERE id=?", id) == 0) throw missing();
    }

    public String export(long id) {
        Card card = get(id);
        return "# " + card.title() + "\n\n## 研究问题\n\n" + card.researchQuestion()
                + "\n\n## 实验条件\n\n" + Objects.toString(card.scopeCondition(), "")
                + "\n\n## 关联引文\n\n" + Objects.toString(card.relatedCitations(), "")
                + "\n\n## 建议设计\n\n" + Objects.toString(card.suggestedDesign(), "") + "\n\n" + DECLARATION + "\n";
    }
}
