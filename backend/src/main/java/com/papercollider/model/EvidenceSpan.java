package com.papercollider.model;

import com.baomidou.mybatisplus.annotation.*;
import com.baomidou.mybatisplus.extension.handlers.JacksonTypeHandler;

import java.util.List;

@TableName(value = "evidence_spans", autoResultMap = true)
public class EvidenceSpan {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long paperId;
    private int pageNumber;
    private int paragraphIndex;
    private String text;
    @TableField(value = "bboxes_json", typeHandler = JacksonTypeHandler.class)
    private List<List<Double>> bboxes;

    public EvidenceSpan() {}

    public EvidenceSpan(int pageNumber, int paragraphIndex, String text, List<List<Double>> bboxes) {
        this.pageNumber = pageNumber;
        this.paragraphIndex = paragraphIndex;
        this.text = text;
        this.bboxes = bboxes;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getPaperId() { return paperId; }
    public void setPaperId(Long paperId) { this.paperId = paperId; }
    public int getPageNumber() { return pageNumber; }
    public int getParagraphIndex() { return paragraphIndex; }
    public String getText() { return text; }
    public List<List<Double>> getBboxes() { return bboxes; }
}
