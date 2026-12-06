package com.papercollider.controller;

import com.papercollider.model.EvidenceSpan;
import com.papercollider.pdf.PaperPdfService;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api")
public class PdfController {
    private final PaperPdfService pdfs;

    public PdfController(PaperPdfService pdfs) {
        this.pdfs = pdfs;
    }

    @PostMapping(value = "/workspaces/{workspaceId}/papers/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public PaperPdfService.UploadResult upload(@PathVariable long workspaceId, @RequestParam MultipartFile file,
            @RequestParam(required = false) String title, @RequestParam(required = false) String authors,
            @RequestParam(required = false) Integer year, @RequestParam(required = false) String summary) {
        return pdfs.upload(workspaceId, file, title, authors, year, summary);
    }

    @GetMapping("/papers/{id}/file")
    public ResponseEntity<Resource> file(@PathVariable long id) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline").body(pdfs.file(id));
    }

    @GetMapping("/papers/{id}/spans")
    public List<EvidenceSpan> spans(@PathVariable long id) {
        return pdfs.listSpans(id);
    }
}
