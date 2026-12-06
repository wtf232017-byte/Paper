package com.papercollider.model;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.util.Arrays;
import java.util.List;

@TableName("empirical_claims")
public class EmpiricalClaim {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long workspaceId;
    private Long paperId;
    private String metric;
    private String effectText;
    private String direction;
    private String scopeTags;
    private Long evidenceSpanId;
    private Long sourceNodeId;
    private Long targetNodeId;

    public Long getSourceNodeId() { return sourceNodeId; }
    public void setSourceNodeId(Long sourceNodeId) { this.sourceNodeId = sourceNodeId; }
    public Long getTargetNodeId() { return targetNodeId; }
    public void setTargetNodeId(Long targetNodeId) { this.targetNodeId = targetNodeId; }

    public Long getEvidenceSpanId() { return evidenceSpanId; }
    public void setEvidenceSpanId(Long evidenceSpanId) { this.evidenceSpanId = evidenceSpanId; }

    public EmpiricalClaim() {
    }

    public EmpiricalClaim(Long workspaceId, Long paperId, String metric, String effectText, String direction, String scopeTags) {
        this.workspaceId = workspaceId;
        this.paperId = paperId;
        this.metric = metric;
        this.effectText = effectText;
        this.direction = direction;
        this.scopeTags = scopeTags;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public Long getPaperId() {
        return paperId;
    }

    public void setPaperId(Long paperId) {
        this.paperId = paperId;
    }

    public String getMetric() {
        return metric;
    }

    public void setMetric(String metric) {
        this.metric = metric;
    }

    public String getEffectText() {
        return effectText;
    }

    public void setEffectText(String effectText) {
        this.effectText = effectText;
    }

    public String getDirection() {
        return direction;
    }

    public void setDirection(String direction) {
        this.direction = direction;
    }

    public String getScopeTags() {
        return scopeTags;
    }

    public List<String> scopeList() {
        if (scopeTags == null) {
            return List.of();
        }
        return Arrays.stream(scopeTags.split("[,，]"))
                .map(String::strip)
                .filter(tag -> !tag.isEmpty())
                .distinct()
                .toList();
    }

    public void setScopeTags(String scopeTags) {
        this.scopeTags = scopeTags;
    }
}
