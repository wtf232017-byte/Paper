package com.papercollider.pdf;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.papercollider.mapper.*;
import com.papercollider.model.EvidenceSpan;
import com.papercollider.model.Paper;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Year;
import java.util.List;

@Service
public class PaperPdfService {
    private final PaperMapper papers;
    private final WorkspaceMapper workspaces;
    private final EvidenceSpanMapper spans;
    private final PdfStorageService storage;
    private final PdfParseService parser;

    public PaperPdfService(PaperMapper papers, WorkspaceMapper workspaces, EvidenceSpanMapper spans,
                           PdfStorageService storage, PdfParseService parser) {
        this.papers = papers;
        this.workspaces = workspaces;
        this.spans = spans;
        this.storage = storage;
        this.parser = parser;
    }

    public record UploadResult(Paper paper, int spanCount) {}

    @Transactional
    public UploadResult upload(long workspaceId, MultipartFile file, String title, String authors,
                               Integer year, String summary) {
        if (workspaces.selectById(workspaceId) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "课题不存在");
        }
        if (year != null && year <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "论文年份必须大于 0");
        }
        String name = StringUtils.getFilename(StringUtils.cleanPath(
                file.getOriginalFilename() == null ? "" : file.getOriginalFilename()));
        if (!StringUtils.hasText(name)) name = "document.pdf";
        String stem = StringUtils.stripFilenameExtension(name);
        Paper paper = new Paper(workspaceId, StringUtils.hasText(title) ? title : (StringUtils.hasText(stem) ? stem : name),
                StringUtils.hasText(authors) ? authors : "Unknown", year == null ? Year.now().getValue() : year, summary);
        try {
            List<EvidenceSpan> parsed = insertWithFile(paper, name, file.getBytes());
            return new UploadResult(paper, parsed.size());
        } catch (IOException ex) {
            throw new UncheckedIOException("无法读取上传文件", ex);
        }
    }

    @Transactional
    public List<EvidenceSpan> insertWithFile(Paper paper, String name, byte[] bytes) {
        paper.setStoredPath(storage.save(bytes));
        paper.setFileName(name);
        List<EvidenceSpan> parsed;
        try {
            parsed = parser.parse(bytes);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "无法解析 PDF，请检查文件是否完整或受密码保护", ex);
        }
        papers.insert(paper);
        for (EvidenceSpan span : parsed) {
            span.setPaperId(paper.getId());
            spans.insert(span);
        }
        return parsed;
    }

    private Paper requirePaper(long id) {
        Paper paper = papers.selectById(id);
        if (paper == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "论文不存在");
        return paper;
    }

    public Resource file(long id) {
        return storage.read(requirePaper(id).getStoredPath());
    }

    public List<EvidenceSpan> listSpans(long id) {
        requirePaper(id);
        return spans.selectList(new QueryWrapper<EvidenceSpan>().eq("paper_id", id)
                .orderByAsc("page_number", "paragraph_index"));
    }

    public void removeEvidence(Paper paper) {
        spans.delete(new QueryWrapper<EvidenceSpan>().eq("paper_id", paper.getId()));
        storage.deleteAfterCommit(paper.getStoredPath());
    }
}
