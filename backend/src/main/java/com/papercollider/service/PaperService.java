package com.papercollider.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.papercollider.mapper.EmpiricalClaimMapper;
import com.papercollider.mapper.EvidenceSpanMapper;
import com.papercollider.mapper.PaperMapper;
import com.papercollider.mapper.WorkspaceMapper;
import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.EvidenceSpan;
import com.papercollider.pdf.PaperPdfService;
import com.papercollider.model.Direction;
import com.papercollider.model.Paper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PaperService {
    private final PaperMapper papers;
    private final WorkspaceMapper workspaces;
    private final EmpiricalClaimMapper claims;
    private final EvidenceSpanMapper spans;
    private final PaperPdfService pdfs;
    private final GraphService graph;

    public PaperService(PaperMapper papers, WorkspaceMapper workspaces, EmpiricalClaimMapper claims,
                        EvidenceSpanMapper spans, PaperPdfService pdfs, GraphService graph) {
        this.papers = papers;
        this.workspaces = workspaces;
        this.claims = claims;
        this.spans = spans;
        this.pdfs = pdfs;
        this.graph = graph;
    }

    public List<Paper> list(Long workspaceId) {
        QueryWrapper<Paper> query = new QueryWrapper<>();
        query.eq(workspaceId != null, "workspace_id", workspaceId).orderByAsc("id");
        return papers.selectList(query);
    }

    @Transactional
    public Paper create(Paper paper) {
        if (paper.getWorkspaceId() == null || workspaces.selectById(paper.getWorkspaceId()) == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请选择存在的课题");
        }
        if (!StringUtils.hasText(paper.getTitle()) || !StringUtils.hasText(paper.getAuthors())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "论文标题和作者不能为空");
        }
        if (paper.getYear() == null || paper.getYear() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "论文年份必须大于 0");
        }
        paper.setId(null);
        papers.insert(paper);
        return paper;
    }

    @Transactional
    public void delete(long id) {
        Paper paper = papers.selectById(id);
        if (paper == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "论文不存在");
        }
        if (claims.selectCount(new QueryWrapper<EmpiricalClaim>().eq("paper_id", id)) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该论文下仍有关联研究主张，禁止直接删除");
        }
        pdfs.removeEvidence(paper);
        papers.deleteById(id);
    }

    public List<EmpiricalClaim> listClaims(long paperId) {
        return claims.selectList(new QueryWrapper<EmpiricalClaim>().eq("paper_id", paperId).orderByAsc("id"));
    }

    @Transactional
    public EmpiricalClaim addClaim(long paperId, EmpiricalClaim input) {
        Paper paper = papers.selectById(paperId);
        if (paper == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "论文不存在");
        }
        EmpiricalClaim claim = new EmpiricalClaim(paper.getWorkspaceId(), paperId,
                StringUtils.hasText(input.getMetric()) ? input.getMetric() : "",
                StringUtils.hasText(input.getEffectText()) ? input.getEffectText() : "",
                Direction.parse(input.getDirection()).name(), input.getScopeTags());
        if (input.getEvidenceSpanId() != null) {
            EvidenceSpan span = spans.selectById(input.getEvidenceSpanId());
            if (span == null || !span.getPaperId().equals(paper.getId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "证据段落必须属于当前论文");
            }
            claim.setEvidenceSpanId(span.getId());
        }
        graph.assignNodes(claim, input.getSourceNodeId(), input.getTargetNodeId());
        claims.insert(claim);
        graph.recomputeTensions(paper.getWorkspaceId());
        return claim;
    }
}
