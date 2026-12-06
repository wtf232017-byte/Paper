package com.papercollider.task;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.papercollider.extractor.*;
import com.papercollider.mapper.WorkspaceMapper;
import com.papercollider.model.EvidenceSpan;
import com.papercollider.model.Paper;
import com.papercollider.pdf.PaperPdfService;
import com.papercollider.service.GraphService;
import com.papercollider.service.PaperService;
import com.papercollider.validator.ClaimValidator;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AnalysisTaskService {
    public record Options(List<Long> paperIds, String baseUrl, @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
                          String apiKey, String model, Boolean mock) {
        @Override public String toString() { return "AnalysisOptions"; }
    }
    public record Started(String taskId, String status) {}
    private record Extracted(long paperId, List<EvidenceSpan> spans, List<CandidateClaim> candidates) {}

    private final WorkspaceMapper workspaces;
    private final JdbcTemplate jdbc;
    private final PaperService papers;
    private final PaperPdfService pdfs;
    private final GraphService graph;
    private final LlmClaimExtractor extractor;
    private final ClaimValidator validator;
    private final LlmConfig defaults;
    private final TaskExecutor executor;
    private final Map<String, AnalysisTask> tasks = new ConcurrentHashMap<>();

    public AnalysisTaskService(WorkspaceMapper workspaces, JdbcTemplate jdbc, PaperService papers, PaperPdfService pdfs,
                               GraphService graph, LlmClaimExtractor extractor, ClaimValidator validator, LlmConfig defaults,
                               @Qualifier("applicationTaskExecutor") TaskExecutor executor) {
        this.workspaces = workspaces;
        this.jdbc = jdbc;
        this.papers = papers;
        this.pdfs = pdfs;
        this.graph = graph;
        this.extractor = extractor;
        this.validator = validator;
        this.defaults = defaults;
        this.executor = executor;
    }

    public Started start(long wid, Options options) {
        if (workspaces.selectById(wid) == null) throw badRequest("课题不存在");
        if (options == null) options = new Options(null, null, null, null, false);
        var selected = options.paperIds() == null ? null : new HashSet<>(options.paperIds());
        var all = papers.list(wid);
        if (selected != null && !all.stream().map(Paper::getId).toList().containsAll(selected))
            throw badRequest("所选论文不存在或不属于当前课题");
        var counts = new HashMap<Long, Integer>();
        jdbc.query("""
                SELECT s.paper_id, COUNT(*) FROM evidence_spans s JOIN papers p ON p.id=s.paper_id
                WHERE p.workspace_id=? GROUP BY s.paper_id
                """, rs -> { counts.put(rs.getLong(1), rs.getInt(2)); }, wid);
        var eligible = all.stream().filter(p -> counts.containsKey(p.getId()) && (selected == null || selected.contains(p.getId()))).toList();
        if (eligible.isEmpty()) throw badRequest("请选择至少一篇已解析出原文段落的论文");
        boolean mock = Boolean.TRUE.equals(options.mock());
        LlmConfig config = mock ? null : defaults.resolve(options.baseUrl(), options.apiKey(), options.model());
        AnalysisTask task = new AnalysisTask(wid);
        int spanCount = eligible.stream().mapToInt(p -> counts.get(p.getId())).sum();
        task.publish("EXTRACTING_SPANS", "待分析 " + eligible.size() + " 篇论文、" + spanCount + " 个段落", 0, 0, 0);
        tasks.put(task.id(), task);
        try {
            executor.execute(() -> analyze(wid, task, eligible, config));
        } catch (org.springframework.core.task.TaskRejectedException ex) {
            tasks.remove(task.id());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "任务队列繁忙，请稍后重试");
        }
        return new Started(task.id(), "RUNNING");
    }

    private void analyze(long wid, AnalysisTask task, List<Paper> papers, LlmConfig config) {
        int accepted = 0, rejected = 0;
        String failure = "无法读取待分析的论文段落";
        try {
            var extracted = new ArrayList<Extracted>();
            for (var paper : papers) {
                task.publish("EXTRACTING_CLAIMS", "正在抽取论文 #" + paper.getId() + " 的候选主张", 0, 0, 0);
                var spans = pdfs.listSpans(paper.getId());
                var candidates = config == null ? extractor.extractMock(paper, spans) : extractor.extract(paper, spans, config);
                extracted.add(new Extracted(paper.getId(), spans, candidates));
            }
            failure = "核查论文引用时失败";
            var verified = new LinkedHashMap<Long, List<ClaimValidator.ValidatedClaim>>();
            for (var item : extracted) {
                var report = validator.validate(item.paperId(), item.spans(), item.candidates());
                accepted += report.accepted().size();
                rejected += report.rejectedReasons().size();
                verified.put(item.paperId(), report.accepted());
                String message = "论文 #" + item.paperId() + " 通过 " + report.accepted().size() + " 条，拦截 "
                        + report.rejectedReasons().size() + " 条 " + String.join("；", report.rejectedReasons());
                task.publish("VALIDATING_EVIDENCE", message.strip(), accepted, rejected, 0);
            }
            failure = "无法保存主张或重算分歧，本次写入已回滚，请检查论文是否仍存在";
            task.publish("DETECTING_TENSIONS", "正在按变量名称对齐主张并重算分歧", accepted, rejected, 0);
            int tensions = graph.appendValidated(wid, verified);
            task.publish("COMPLETED", "通过 " + accepted + " 条，拦截 " + rejected + " 条，生成 " + tensions + " 项对账", accepted, rejected, tensions);
        } catch (LlmClaimExtractor.ExtractionFailure ex) {
            task.publish("FAILED", ex.getMessage(), accepted, rejected, 0);
        } catch (RuntimeException ex) {
            task.publish("FAILED", failure, accepted, rejected, 0);
        }
    }

    private AnalysisTask task(String id) {
        var task = tasks.get(id);
        if (task == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "任务不存在");
        return task;
    }

    public AnalysisTask.State state(String id) { return task(id).state(); }
    public SseEmitter events(String id) { return task(id).subscribe(); }
    private static ResponseStatusException badRequest(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
