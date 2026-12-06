package com.papercollider.validator;

import com.papercollider.extractor.CandidateClaim;
import com.papercollider.model.Direction;
import com.papercollider.model.EvidenceSpan;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ClaimValidatorTest {
    private CandidateClaim candidate(long span, String quote, String direction, String scope) {
        return new CandidateClaim("", "", null, null, direction, scope, span, quote);
    }

    @Test
    void checksPaperAndQuoteAndPreservesMissingInformation() {
        var span = new EvidenceSpan(1, 0, "Participants took 19%\n longer.", List.of());
        span.setPaperId(1L);
        span.setId(10L);
        var foreign = new EvidenceSpan(2, 0, "Participants took 19% longer.", List.of());
        foreign.setPaperId(2L);
        foreign.setId(20L);
        var validator = new ClaimValidator();
        var report = validator.validate(1, List.of(span, foreign), List.of(
                candidate(10, "19% LONGER", "increase", "熟悉任务"),
                candidate(999, "19% longer", "INCREASE", ""),
                candidate(10, "19% faster", "DECREASE", ""),
                candidate(10, "Participants took", "UNKNOWN", "")));
        assertEquals(2, report.accepted().size());
        assertEquals(Direction.INCREASE, report.accepted().get(0).direction());
        var uncertain = report.accepted().get(1);
        assertEquals(Direction.UNKNOWN, uncertain.direction());
        assertEquals("", uncertain.scopeTags());
        assertEquals("", uncertain.metric());
        assertEquals("", uncertain.effectText());
        assertEquals(List.of("段落 ID 不存在或不属于当前论文", "引用原句未在对应段落中出现，疑似幻觉"), report.rejectedReasons());
        assertEquals(report.rejectedReasons().get(0), validator.validate(1, List.of(foreign),
                List.of(candidate(20, "19% longer", "INCREASE", ""))).rejectedReasons().get(0));
    }
}
