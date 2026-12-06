package com.papercollider.dto;

import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.EvidenceSpan;
import com.papercollider.model.Paper;
import com.papercollider.model.TensionType;

import java.util.List;

public record TensionSummary(long workspaceId, List<Claim> claims, List<String> availableScopeTags,
                             List<Pair> tensions) {
    public record Claim(long id, long workspaceId, long paperId, String metric, String effectText,
                        String direction, String scopeTags, List<String> scopeList,
                        String paperTitle, String paperAuthors, int paperYear, Long evidenceSpanId,
                        Integer evidencePageNumber, List<List<Double>> evidenceBboxes, boolean paperHasPdf,
                        Long sourceNodeId, Long targetNodeId) {
        public long getClaimId() { return id; }
        public static Claim from(EmpiricalClaim claim, Paper paper, EvidenceSpan span) {
            return new Claim(claim.getId(), claim.getWorkspaceId(), claim.getPaperId(), claim.getMetric(),
                    claim.getEffectText(), claim.getDirection(), claim.getScopeTags(), claim.scopeList(),
                    paper.getTitle(), paper.getAuthors(), paper.getYear(), claim.getEvidenceSpanId(),
                    span == null ? null : span.getPageNumber(), span == null ? null : span.getBboxes(), paper.hasPdf(),
                    claim.getSourceNodeId(), claim.getTargetNodeId());
        }
    }

    public record Pair(Claim claimA, Claim claimB, TensionType type, String reason, boolean scopeDiffers) {}
}
