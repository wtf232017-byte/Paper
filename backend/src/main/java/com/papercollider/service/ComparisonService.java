package com.papercollider.service;

import com.papercollider.model.Direction;
import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.TensionType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.Locale;
import java.util.Set;

@Service
public class ComparisonService {
    public record Result(TensionType type, String reason, boolean scopeDiffers) {}

    public Result compare(EmpiricalClaim a, EmpiricalClaim b) {
        Direction first = Direction.parse(a.getDirection());
        Direction second = Direction.parse(b.getDirection());
        Set<String> scopesA = Set.copyOf(a.scopeList());
        Set<String> scopesB = Set.copyOf(b.scopeList());
        if (!StringUtils.hasText(a.getMetric()) || !StringUtils.hasText(b.getMetric())
                || !StringUtils.hasText(a.getEffectText()) || !StringUtils.hasText(b.getEffectText())
                || scopesA.isEmpty() || scopesB.isEmpty()
                || first == Direction.UNKNOWN || second == Direction.UNKNOWN) {
            return new Result(TensionType.UNCERTAIN, "关键信息缺失或效应方向未知，无法确凿判定。", false);
        }

        String metricA = a.getMetric().strip();
        String metricB = b.getMetric().strip();
        if (!metricA.toLowerCase(Locale.ROOT).equals(metricB.toLowerCase(Locale.ROOT))) {
            return new Result(TensionType.METRIC_MISMATCH,
                    "“" + metricA + "”与“" + metricB + "”的测量口径不同，不可直接归结为学术矛盾。", false);
        }

        if ((first == Direction.INCREASE && second == Direction.DECREASE)
                || (first == Direction.DECREASE && second == Direction.INCREASE)) {
            boolean scopeDiffers = !scopesA.equals(scopesB);
            String reason = "同一指标的效应方向相反。";
            if (scopeDiffers) {
                reason += "双方实验条件存在差异，建议用条件透镜核查是否为假矛盾。";
            }
            return new Result(TensionType.APPARENT_CONTRADICTION, reason, scopeDiffers);
        }
        if (first == second) {
            return new Result(TensionType.SAME_DIRECTION, "同一指标的效应方向一致。", false);
        }
        return new Result(TensionType.UNCERTAIN, "一方报告无变化，另一方报告有变化，需进一步核查。", false);
    }
}
