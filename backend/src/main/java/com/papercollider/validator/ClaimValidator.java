package com.papercollider.validator;

import com.papercollider.extractor.CandidateClaim;
import com.papercollider.model.Direction;
import com.papercollider.model.EvidenceSpan;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class ClaimValidator {
    public record ValidatedClaim(String independentVariable, String dependentVariable, String metric, String effectText,
                                 Direction direction, String scopeTags, long evidenceSpanId, String verbatimQuote) {}
    public record ValidationReport(List<ValidatedClaim> accepted, List<String> rejectedReasons) {}

    public ValidationReport validate(long paperId, List<EvidenceSpan> spans, List<CandidateClaim> candidates) {
        Map<Long, EvidenceSpan> byId = new HashMap<>();
        for (var span : spans) if (Objects.equals(span.getPaperId(), paperId)) byId.put(span.getId(), span);
        var accepted = new ArrayList<ValidatedClaim>();
        var rejected = new ArrayList<String>();
        for (var c : candidates) {
            var span = c == null || c.evidenceSpanId() == null ? null : byId.get(c.evidenceSpanId());
            if (span == null) {
                rejected.add("段落 ID 不存在或不属于当前论文");
                continue;
            }
            String quote = normalized(c.verbatimQuote());
            if (quote.isEmpty() || !normalized(span.getText()).contains(quote)) {
                rejected.add("引用原句未在对应段落中出现，疑似幻觉");
                continue;
            }
            accepted.add(new ValidatedClaim(c.independentVariable(), c.dependentVariable(), Objects.toString(c.metric(), ""),
                    Objects.toString(c.effectText(), ""), Direction.parse(c.direction()), c.scopeTags(), span.getId(), c.verbatimQuote()));
        }
        return new ValidationReport(List.copyOf(accepted), List.copyOf(rejected));
    }

    private static String normalized(String value) {
        return Objects.toString(value, "").replaceAll("(?U)\\s+", " ").strip().toLowerCase(Locale.ROOT);
    }
}
