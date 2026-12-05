package com.papercollider.service;

import com.papercollider.model.Direction;
import com.papercollider.model.EmpiricalClaim;
import org.junit.jupiter.api.Test;

import static com.papercollider.model.TensionType.*;
import static org.junit.jupiter.api.Assertions.*;

class ComparisonServiceTest {
    private final ComparisonService service = new ComparisonService();

    private EmpiricalClaim claim(String metric, String direction, String tags) {
        return new EmpiricalClaim(1L, 1L, metric, "原始效应文本", direction, tags);
    }

    @Test
    void missingFieldsTakePriorityOverDifferentMetrics() {
        EmpiricalClaim a = claim("任务完成耗时", "DECREASE", "条件甲");
        EmpiricalClaim b = claim("主观感知速度", "INCREASE", "   ");
        assertEquals(UNCERTAIN, service.compare(a, b).type());
        b.setScopeTags("条件乙");
        b.setDirection("UNKNOWN");
        assertEquals(UNCERTAIN, service.compare(a, b).type());
        b.setDirection("INCREASE");
        b.setEffectText(" ");
        assertEquals(UNCERTAIN, service.compare(a, b).type());
        b.setEffectText("原始效应文本");
        a.setMetric(null);
        assertEquals(UNCERTAIN, service.compare(a, b).type());
    }

    @Test
    void invalidOrMissingDirectionIsUnknown() {
        assertEquals(Direction.UNKNOWN, Direction.parse(null));
        assertEquals(Direction.UNKNOWN, Direction.parse(" "));
        assertEquals(Direction.UNKNOWN, Direction.parse("faster"));
        assertEquals(Direction.DECREASE, Direction.parse(" decrease "));
    }

    @Test
    void differentMetricsTakePriorityOverOppositeDirections() {
        var result = service.compare(claim("任务完成耗时", "DECREASE", "条件甲"),
                claim("主观感知速度", "INCREASE", "条件乙"));
        assertEquals(METRIC_MISMATCH, result.type());
        assertTrue(result.reason().contains("任务完成耗时"));
        assertTrue(result.reason().contains("主观感知速度"));
    }

    @Test
    void oppositeDirectionsHighlightDifferentScopeSets() {
        var result = service.compare(claim(" Time ", "INCREASE", "条件甲"), claim("time", "DECREASE", "条件乙"));
        assertEquals(APPARENT_CONTRADICTION, result.type());
        assertTrue(result.scopeDiffers());
        assertTrue(result.reason().contains("条件透镜"));
    }

    @Test
    void scopeOrderSpacingAndDuplicatesDoNotChangeTheSet() {
        var result = service.compare(claim("耗时", "DECREASE", "条件甲,条件乙,条件乙"),
                claim("耗时", "INCREASE", " 条件乙，条件甲 "));
        assertEquals(APPARENT_CONTRADICTION, result.type());
        assertFalse(result.scopeDiffers());
    }

    @Test
    void equalKnownDirectionsAgreeIncludingNoChange() {
        for (String direction : new String[]{"INCREASE", "DECREASE", "NO_CHANGE"}) {
            assertEquals(SAME_DIRECTION, service.compare(claim("耗时", direction, "条件甲"),
                    claim("耗时", direction, "条件乙")).type());
        }
    }

    @Test
    void noChangeAndDirectionalEffectNeedFurtherReview() {
        EmpiricalClaim unchanged = claim("耗时", "NO_CHANGE", "条件甲");
        assertEquals(UNCERTAIN, service.compare(unchanged, claim("耗时", "INCREASE", "条件甲")).type());
        assertEquals(UNCERTAIN, service.compare(unchanged, claim("耗时", "DECREASE", "条件甲")).type());
    }

    @Test
    void swappingClaimsPreservesTheType() {
        EmpiricalClaim a = claim("耗时", "DECREASE", "条件甲");
        for (EmpiricalClaim b : new EmpiricalClaim[]{claim("速度", "INCREASE", "条件甲"),
                claim("耗时", "INCREASE", "条件乙"), claim("耗时", "DECREASE", "条件甲"),
                claim("耗时", "NO_CHANGE", "条件甲"), claim("耗时", "UNKNOWN", "")}) {
            assertEquals(service.compare(a, b).type(), service.compare(b, a).type());
        }
    }
}
