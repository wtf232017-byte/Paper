package com.papercollider.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.papercollider.dto.TensionSummary;
import com.papercollider.mapper.EmpiricalClaimMapper;
import com.papercollider.model.VariableNode.Role;
import com.papercollider.mapper.PaperMapper;
import com.papercollider.mapper.WorkspaceMapper;
import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.EvidenceSpan;
import com.papercollider.pdf.DemoPdf;
import com.papercollider.pdf.PaperPdfService;
import com.papercollider.model.Paper;
import com.papercollider.model.Workspace;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class WorkspaceService implements ApplicationRunner {
    private final WorkspaceMapper workspaces;
    private final PaperMapper papers;
    private final EmpiricalClaimMapper claims;
    private final GraphService graph;
    private final PaperPdfService pdfs;

    public WorkspaceService(WorkspaceMapper workspaces, PaperMapper papers, EmpiricalClaimMapper claims,
                            GraphService graph, PaperPdfService pdfs) {
        this.workspaces = workspaces;
        this.papers = papers;
        this.claims = claims;
        this.graph = graph;
        this.pdfs = pdfs;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (workspaces.selectCount(null) == 0) {
            Workspace demo = new Workspace("AI 编程效率分歧案：Peng 2023 vs METR 2025",
                    "对比两篇经典实证研究在任务熟悉度与耗时指标上的表象分歧", 1);
            workspaces.insert(demo);
            insertDemoPapersAndClaims(demo.getId());
        }
    }

    public List<Workspace> list() {
        return workspaces.selectList(new QueryWrapper<Workspace>().orderByAsc("id"));
    }

    public TensionSummary tensions(long workspaceId) {
        return graph.tensions(workspaceId);
    }

    public Workspace create(String name, String description) {
        if (!StringUtils.hasText(name)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "课题名称不能为空");
        }
        Workspace workspace = new Workspace(name, description, 0);
        workspaces.insert(workspace);
        return workspace;
    }

    @Transactional
    public void reset(long id) {
        Workspace workspace = workspaces.selectById(id);
        if (workspace == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "课题不存在");
        }
        if (workspace.getIsBuiltin() != 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "仅允许重置内置课题");
        }
        graph.clearForReset(id);
        for (Paper paper : papers.selectList(new QueryWrapper<Paper>().eq("workspace_id", id))) {
            pdfs.removeEvidence(paper);
        }
        papers.delete(new QueryWrapper<Paper>().eq("workspace_id", id));
        insertDemoPapersAndClaims(id);
    }

    private void insertDemoPapersAndClaims(long workspaceId) {
        Paper peng = new Paper(workspaceId,
                "The Impact of AI on Developer Productivity: Evidence from GitHub Copilot",
                "Peng et al.", 2023, "受试者完成编程任务的平均耗时缩短 55.8%（55.8% faster）。");
        Paper metr = new Paper(workspaceId,
                "Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity",
                "METR", 2025, "资深开发者在自有高熟悉度仓库中的任务完成耗时增加 19%（19% longer completion time）。");
        List<EvidenceSpan> pengSpans = pdfs.insertWithFile(peng, "Peng-2023-demo.pdf", DemoPdf.peng());
        List<EvidenceSpan> metrSpans = pdfs.insertWithFile(metr, "METR-2025-demo.pdf", DemoPdf.metr());
        long source = graph.createNode(workspaceId, "AI 编程工具", Role.INDEPENDENT);
        long target = graph.createNode(workspaceId, "开发效率（疑似混同指标）", Role.DEPENDENT);
        insertDemoClaim(new EmpiricalClaim(workspaceId, peng.getId(), "任务完成耗时",
                "55.8% faster（平均耗时缩短 55.8%）", "DECREASE", "标准化新任务,陌生代码库"), pengSpans, "55.8% faster", source, target);
        insertDemoClaim(new EmpiricalClaim(workspaceId, metr.getId(), "任务完成耗时",
                "19% longer completion time（完成耗时增加 19%）", "INCREASE", "自有高熟悉度仓库,资深开源开发者"),
                metrSpans, "19% longer completion time", source, target);
        insertDemoClaim(new EmpiricalClaim(workspaceId, metr.getId(), "主观感知速度",
                "开发者主观自评加速约 20%（perceived ~20% speedup）", "INCREASE", "自有高熟悉度仓库,资深开源开发者"),
                metrSpans, "perceived ~20% speedup", source, target);
        graph.recomputeTensions(workspaceId);
    }

    private void insertDemoClaim(EmpiricalClaim claim, List<EvidenceSpan> parsed, String phrase, long source, long target) {
        EvidenceSpan evidence = parsed.stream().filter(span -> span.getText().contains(phrase)).findFirst()
                .orElseThrow(() -> new IllegalStateException("演示 PDF 未找到对应原文：" + phrase));
        claim.setEvidenceSpanId(evidence.getId());
        claim.setSourceNodeId(source);
        claim.setTargetNodeId(target);
        claims.insert(claim);
    }
}
