import { useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import type { ComparisonClaim, Tension } from '../types/comparison'
import type { ReadingTarget } from '../types/paper'
import { DirectionTag, EvidenceButton, ScopeTags, TensionTag } from './ui/Marks'

interface Props {
  tensions: Tension[]
  matchingIds: Set<number>
  filtering: boolean
  onRead: (target: ReadingTarget) => void
}

function Ledger({ a, b, onRead }: { a: ComparisonClaim; b: ComparisonClaim; onRead: Props['onRead'] }) {
  const text = (value: string | null) => value
    ? <span className="cell-text">{value}</span>
    : <span className="cell-empty">未提供</span>
  return (
    <table className="ledger" aria-label="双文献并排边界对账表">
      <thead>
        <tr>
          <th scope="col">对账项</th>
          <th scope="col">Paper A · {a.paperAuthors}（<span className="num">{a.paperYear}</span>）</th>
          <th scope="col">Paper B · {b.paperAuthors}（<span className="num">{b.paperYear}</span>）</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">论文</th>
          <td>{text(a.paperTitle)}</td>
          <td>{text(b.paperTitle)}</td>
        </tr>
        <tr>
          <th scope="row">测量指标</th>
          <td>{text(a.metric)}</td>
          <td>{text(b.metric)}</td>
        </tr>
        <tr>
          <th scope="row">原始效应文本</th>
          <td>{text(a.effectText)}</td>
          <td>{text(b.effectText)}</td>
        </tr>
        <tr>
          <th scope="row">方向</th>
          <td><DirectionTag direction={a.direction} /></td>
          <td><DirectionTag direction={b.direction} /></td>
        </tr>
        <tr>
          <th scope="row">实验条件</th>
          <td><ScopeTags tags={a.scopeList} /></td>
          <td><ScopeTags tags={b.scopeList} /></td>
        </tr>
        <tr>
          <th scope="row">原文定位</th>
          <td><EvidenceButton claim={a} onRead={onRead} /></td>
          <td><EvidenceButton claim={b} onRead={onRead} /></td>
        </tr>
      </tbody>
    </table>
  )
}

/** 分歧诊断与双文献并排对账单：逐条列出被筛掉的分歧，并标明已淡出。 */
export function TensionLedger({ tensions, matchingIds, filtering, onRead }: Props) {
  // 首次进入时展开第一组未被筛掉的分歧，其余由用户自行展开。
  const [openKeys, setOpenKeys] = useState<Set<string>>(() => {
    const first = tensions.find(({ claimA, claimB }) =>
      !(filtering && !(matchingIds.has(claimA.id) && matchingIds.has(claimB.id))))
    return first ? new Set([`${first.claimA.id}-${first.claimB.id}`]) : new Set()
  })
  if (tensions.length === 0) {
    return (
      <div className="ledger-empty">
        <strong>暂无可对账的跨论文主张</strong>
        <p>至少需要两篇论文的实证主张，AI 解析完成后这里会列出分歧诊断与并排对账表。</p>
      </div>
    )
  }
  function toggle(key: string, open: boolean) {
    setOpenKeys(previous => {
      const next = new Set(previous)
      if (open) next.add(key)
      else next.delete(key)
      return next
    })
  }
  return (
    <div className="tension-list">
      {tensions.map(({ claimA, claimB, type, reason }) => {
        const key = `${claimA.id}-${claimB.id}`
        const faded = filtering && !(matchingIds.has(claimA.id) && matchingIds.has(claimB.id))
        return (
          <details className={`tension${faded ? ' is-faded' : ''}`} key={key} open={openKeys.has(key)}
            onToggle={event => toggle(key, event.currentTarget.open)}>
            <summary>
              <span className="tension-type"><TensionTag type={type} /></span>
              <span className="tension-main">
                <span className="tension-pair">
                  <b>{claimA.paperAuthors}</b> <span className="num">({claimA.paperYear})</span>
                  <X aria-label="对比" />
                  <b>{claimB.paperAuthors}</b> <span className="num">({claimB.paperYear})</span>
                </span>
                <span className="tension-reason">{reason}</span>
              </span>
              {faded && <span className="tension-faded">当前条件下已淡出</span>}
              <ChevronDown className="tension-chevron" />
            </summary>
            <div className="tension-ledger">
              <Ledger a={claimA} b={claimB} onRead={onRead} />
            </div>
          </details>
        )
      })}
    </div>
  )
}
