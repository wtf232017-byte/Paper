import { AlertCircle, ArrowDown, ArrowUp, Check, HelpCircle, Minus, Ruler, Zap, type LucideIcon } from 'lucide-react'
import type { ComparisonClaim, TensionType } from '../../types/comparison'
import type { ReadingTarget } from '../../types/paper'

export const DIRECTION_META: Record<string, { label: string; Icon: LucideIcon }> = {
  INCREASE: { label: '增加', Icon: ArrowUp },
  DECREASE: { label: '减少', Icon: ArrowDown },
  NO_CHANGE: { label: '无变化', Icon: Minus },
  UNKNOWN: { label: '未知', Icon: HelpCircle },
}

export function DirectionTag({ direction }: { direction: string }) {
  const meta = DIRECTION_META[direction] ?? DIRECTION_META.UNKNOWN
  const Icon = meta.Icon
  return <span className="tag tag-soft" title={direction}><Icon />{meta.label}</span>
}

export const TENSION_META: Record<TensionType, { label: string; tone: string; Icon: LucideIcon }> = {
  APPARENT_CONTRADICTION: { label: '表象矛盾', tone: 'tag-solid', Icon: Zap },
  METRIC_MISMATCH: { label: '测量口径错位', tone: '', Icon: Ruler },
  UNCERTAIN: { label: '不确定', tone: 'tag-dashed', Icon: HelpCircle },
  SAME_DIRECTION: { label: '方向一致', tone: 'tag-soft', Icon: Check },
}

export function TensionTag({ type }: { type: TensionType }) {
  const meta = TENSION_META[type]
  const Icon = meta.Icon
  return <span className={`tag ${meta.tone}`}><Icon />{meta.label}</span>
}

export function ScopeTags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return <span className="cell-empty">未提供</span>
  return <span className="cell-tags">{tags.map(tag => <span className="tag" key={tag}>{tag}</span>)}</span>
}

/** 没有原文定位的主张一律显示「待核查」，绝不虚构高亮框。 */
export function Unverified() {
  return <span className="unverified"><AlertCircle />待核查（无原文定位）</span>
}

export function evidenceTarget(claim: ComparisonClaim): ReadingTarget | null {
  if (!claim.paperHasPdf || !claim.evidenceSpanId || !claim.evidencePageNumber || !claim.evidenceBboxes?.length) return null
  return {
    paperId: claim.paperId,
    title: claim.paperTitle,
    pageNumber: claim.evidencePageNumber,
    bboxes: claim.evidenceBboxes,
  }
}

export function EvidenceButton({ claim, onRead }: { claim: ComparisonClaim; onRead: (target: ReadingTarget) => void }) {
  const target = evidenceTarget(claim)
  if (!target) return <Unverified />
  return (
    <button className="btn btn-sm" onClick={() => onRead(target)}>
      查看原文 <span className="num">p.{target.pageNumber}</span>
    </button>
  )
}
