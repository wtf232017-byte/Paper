import type { Analysis, ComparisonClaim, TensionType } from '../types/comparison'
import type { ReadingTarget } from '../types/paper'
import EvidenceLink from './EvidenceLink'

const typeLabels: Record<TensionType, string> = {
  APPARENT_CONTRADICTION: '⚡ 表象矛盾',
  METRIC_MISMATCH: '📐 测量口径错位',
  UNCERTAIN: '❓ 不确定',
  SAME_DIRECTION: '方向一致',
}

function Ledger({ a, b, onRead }: { a: ComparisonClaim; b: ComparisonClaim; onRead: (target: ReadingTarget) => void }) {
  const rows = [
    ['论文标题与年份', `${a.paperTitle}（${a.paperYear}）`, `${b.paperTitle}（${b.paperYear}）`],
    ['测量指标', a.metric, b.metric],
    ['原始效应文本', a.effectText, b.effectText],
    ['方向', a.direction, b.direction],
    ['实验条件', a.scopeTags, b.scopeTags],
  ]
  return (
    <table className="ledger" aria-label="双文献并排边界对账表">
      <thead><tr><th scope="col">对账项</th><th scope="col">Paper A</th><th scope="col">Paper B</th></tr></thead>
      <tbody>{rows.map(([label, left, right]) => (
        <tr key={label}><th scope="row">{label}</th><td>{left || '未提供'}</td><td>{right || '未提供'}</td></tr>
      ))}
        <tr><th scope="row">原文定位</th><td><EvidenceLink claim={a} onRead={onRead} /></td><td><EvidenceLink claim={b} onRead={onRead} /></td></tr>
      </tbody>
    </table>
  )
}

interface Props {
  analysis: Analysis
  matchingIds: Set<number>
  filtering: boolean
  onDraftGap: () => void
  onRead: (target: ReadingTarget) => void
}

export default function ComparisonPanel({ analysis, matchingIds, filtering, onRead, onDraftGap }: Props) {
  const paperCount = new Set(analysis.claims.filter(c => matchingIds.has(c.id)).map(c => c.paperId)).size
  return (
    <section className="comparison" aria-labelledby="comparison-title">
      <div className="section-heading">
        <h2 id="comparison-title">分歧诊断与对账单</h2>
        <p role="status">当前条件下命中 <strong>{paperCount}</strong> 篇研究 / <strong>{matchingIds.size}</strong> 条主张</p>
      </div>
      {filtering && paperCount === 1 && <div className="evidence-gap">
        <strong>🎯 缺失对照证据格（Missing Evidence Cell）：</strong>当前实验条件下仅剩 1 项研究符合，原有表象矛盾已消解，尚缺乏同条件下的对照研究。
        <div className="actions"><button className="secondary" onClick={onDraftGap}>基于此空白生成开题卡</button></div>
      </div>}
      {analysis.tensions.length === 0 && <p className="hint">暂无跨论文主张可对账。</p>}
      {analysis.tensions.map(({ claimA, claimB, type, reason }) => {
        const faded = filtering && !(matchingIds.has(claimA.id) && matchingIds.has(claimB.id))
        return (
          <details className={`tension panel${faded ? ' faded' : ''}`} key={`${claimA.id}-${claimB.id}`}>
            <summary>
              <span className="pair-line">
                <span className={`badge ${type}`}>{typeLabels[type]}</span>
                <span>{claimA.paperAuthors} ({claimA.paperYear}) / {claimB.paperAuthors} ({claimB.paperYear})</span>
                {faded && <span className="fade-note">当前条件下已淡出</span>}
              </span>
              <span className="reason">{reason}</span>
            </summary>
            <Ledger a={claimA} b={claimB} onRead={onRead} />
          </details>
        )
      })}
    </section>
  )
}
