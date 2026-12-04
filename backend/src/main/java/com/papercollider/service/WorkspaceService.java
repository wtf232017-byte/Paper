package com.papercollider.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.papercollider.mapper.EmpiricalClaimMapper;
import com.papercollider.mapper.PaperMapper;
import com.papercollider.mapper.WorkspaceMapper;
import com.papercollider.model.EmpiricalClaim;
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

    public WorkspaceService(WorkspaceMapper workspaces, PaperMapper papers, EmpiricalClaimMapper claims) {
        this.workspaces = workspaces;
        this.papers = papers;
        this.claims = claims;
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
        claims.delete(new QueryWrapper<EmpiricalClaim>().eq("workspace_id", id));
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
        papers.insert(peng);
        papers.insert(metr);
        claims.insert(new EmpiricalClaim(workspaceId, peng.getId(), "任务完成耗时",
                "55.8% faster（平均耗时缩短 55.8%）", "DECREASE", "标准化新任务,陌生代码库"));
        claims.insert(new EmpiricalClaim(workspaceId, metr.getId(), "任务完成耗时",
                "19% longer completion time（完成耗时增加 19%）", "INCREASE", "自有高熟悉度仓库,资深开源开发者"));
    }
}
