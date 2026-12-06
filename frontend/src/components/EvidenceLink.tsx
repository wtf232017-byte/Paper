import type { ComparisonClaim } from '../types/comparison'
import type { ReadingTarget } from '../types/paper'

export default function EvidenceLink({ claim, onRead }: {
  claim?: ComparisonClaim
  onRead: (target: ReadingTarget) => void
}) {
  if (!claim?.paperHasPdf || !claim.evidenceSpanId || !claim.evidencePageNumber || !claim.evidenceBboxes?.length) {
    return <span className="unverified">待核查（无原文定位）</span>
  }
  const target = {
    paperId: claim.paperId, title: claim.paperTitle,
    pageNumber: claim.evidencePageNumber, bboxes: claim.evidenceBboxes,
  }
  return <button className="secondary evidence-link" onClick={() => onRead(target)}>查看原文 p.{target.pageNumber}</button>
}
