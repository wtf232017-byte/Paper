import { useState, type FormEvent } from 'react'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { addClaim, deletePaper, getSpans } from '../api/paperApi'
import { errorMessage } from '../api/request'
import type { GraphEdge, GraphState } from '../types/graph'
import type { EvidenceSpan, Paper, ReadingTarget } from '../types/paper'
import { DirectionTag, EvidenceButton, ScopeTags } from './ui/Marks'

interface ItemProps {
  paper: Paper
  claims: GraphEdge[]
  defaultOpen: boolean
  filtering: boolean
  matchingIds: Set<number>
  onRead: (target: ReadingTarget) => void
  onChanged: () => void
  onDeleted: (id: number) => void
  onError: (title: string, detail: string) => void
  onNotice: (title: string, detail?: string) => void
}

const DIRECTIONS = ['INCREASE', 'DECREASE', 'NO_CHANGE', 'UNKNOWN']

function PaperItem({ paper, claims, defaultOpen, filtering, matchingIds, onRead, onChanged, onDeleted, onError, onNotice }: ItemProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [busy, setBusy] = useState(false)
  const [spans, setSpans] = useState<EvidenceSpan[] | null>(null)
  const [adding, setAdding] = useState(false)

  async function loadSpans() {
    if (spans !== null) return
    setBusy(true)
    try {
      setSpans(await getSpans(paper.id))
    } catch (cause) {
      onError('原文段落加载失败', errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function toggleSpans() {
    if (spans !== null) {
      setSpans(null)
      return
    }
    await loadSpans()
  }

  async function toggleAdding() {
    const next = !adding
    setAdding(next)
    if (next && paper.hasPdf) await loadSpans()
  }

  async function remove() {
    setBusy(true)
    try {
      await deletePaper(paper.id)
      onDeleted(paper.id)
      onNotice(`已删除《${paper.title}》`)
    } catch (cause) {
      // 后端在仍有关联主张时返回 409，这里把原因原样展示出来。
      onError(`无法删除《${paper.title}》`, errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const spanId = String(fields.get('evidenceSpanId') ?? '')
    setBusy(true)
    try {
      await addClaim(paper.id, {
        metric: String(fields.get('metric')).trim(),
        effectText: String(fields.get('effectText')).trim(),
        direction: String(fields.get('direction')),
        scopeTags: String(fields.get('scopeTags')).trim(),
        evidenceSpanId: spanId ? Number(spanId) : undefined,
      })
      setAdding(false)
      onChanged()
      onNotice('主张已添加', spanId ? '已关联原文段落' : '未关联原文段落，标记为待核查')
    } catch (cause) {
      onError('主张添加失败', errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="paper">
      <div className="paper-row">
        <span className="paper-year">{paper.year}</span>
        <div>
          <h3 className="paper-title">{paper.title}</h3>
          <p className="paper-authors">{paper.authors}{paper.fileName ? ` · ${paper.fileName}` : ''}</p>
          {paper.summary && <p className="paper-summary">{paper.summary}</p>}
        </div>
        <div className="paper-tools">
          <span className="tag tag-soft">{claims.length} 条主张</span>
          {paper.hasPdf && <span className="tag">PDF</span>}
          <button className="btn btn-ghost btn-icon btn-sm" aria-expanded={open} aria-label={open ? '收起详情' : '展开详情'} onClick={() => setOpen(!open)}>
            <ChevronDown style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 180ms' }} />
          </button>
          <button className="btn btn-ghost btn-icon btn-sm btn-danger" aria-label={`删除《${paper.title}》`} disabled={busy} onClick={remove}>
            <Trash2 />
          </button>
        </div>
      </div>
      {open && (
        <div className="paper-detail">
          <section aria-label="研究主张">
            <div className="detail-head">
              <h4>研究主张 · {claims.length}</h4>
              <span className="spacer" />
              <button className="btn btn-sm" aria-expanded={adding} disabled={busy} onClick={toggleAdding}>
                <Plus />新增主张
              </button>
            </div>
            {claims.length === 0
              ? <p className="hint">这篇论文还没有实证主张。可运行 AI 解析，或手动新增一条。</p>
              : (
                <div className="claim-list">
                  {claims.map(claim => (
                    <div className={`claim-row${filtering && !matchingIds.has(claim.claimId) ? ' is-faded' : ''}`} key={claim.claimId}>
                      <div>
                        <p className="claim-metric">{claim.metric || '未提供指标'}</p>
                        <p className="claim-effect">{claim.effectText || '未提供效应文本'}</p>
                        <div className="claim-meta">
                          <DirectionTag direction={claim.direction} />
                          <ScopeTags tags={claim.scopeList} />
                        </div>
                      </div>
                      <EvidenceButton claim={claim} onRead={onRead} />
                    </div>
                  ))}
                </div>
              )}
            {adding && (
              <form className="claim-form" style={{ marginTop: 12 }} onSubmit={submitClaim}>
                <label className="field">
                  <span>测量指标</span>
                  <input className="input" name="metric" required placeholder="例如：任务完成耗时" />
                </label>
                <label className="field">
                  <span>原始效应文本（请原样摘录）</span>
                  <textarea className="textarea" name="effectText" rows={2} required placeholder="例如：55.8% faster（平均耗时缩短 55.8%）" />
                </label>
                <div className="form-row">
                  <label className="field">
                    <span>方向</span>
                    <select className="select" name="direction" defaultValue="UNKNOWN">
                      {DIRECTIONS.map(value => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>实验条件（逗号分隔）</span>
                    <input className="input" name="scopeTags" placeholder="例如：标准化新任务, 陌生代码库" />
                  </label>
                </div>
                <label className="field">
                  <span>原文定位（可选）</span>
                  <select className="select" name="evidenceSpanId" defaultValue="">
                    <option value="">不关联原文段落（标记为待核查）</option>
                    {(spans ?? []).map(span => (
                      <option key={span.id} value={span.id}>p.{span.pageNumber} · {span.text.slice(0, 60)}</option>
                    ))}
                  </select>
                </label>
                <div className="inspector-actions">
                  <button className="btn btn-primary" disabled={busy}>保存主张</button>
                  <button className="btn btn-ghost" type="button" onClick={() => setAdding(false)}>取消</button>
                </div>
              </form>
            )}
          </section>
          {paper.hasPdf && (
            <section aria-label="原文段落">
              <div className="detail-head">
                <h4>原文段落</h4>
                <span className="spacer" />
                <button className="btn btn-sm" aria-expanded={spans !== null} disabled={busy} onClick={toggleSpans}>
                  {spans === null ? '查看 PDF 切分段落' : '收起原文段落'}
                </button>
              </div>
              {spans !== null && (spans.length === 0
                ? (
                  <p className="inline-note">
                    未提取到可选中文本（可能为扫描版 PDF），标记为待核查。
                    <button className="btn btn-sm" onClick={() => onRead({ paperId: paper.id, title: paper.title, pageNumber: 1, bboxes: [] })}>打开 PDF</button>
                  </p>
                )
                : (
                  <div className="span-list">
                    {spans.map(span => (
                      <button className="span-item" key={span.id} onClick={() => onRead({
                        paperId: paper.id, title: paper.title, pageNumber: span.pageNumber, bboxes: span.bboxes,
                      })}>
                        <span className="num">p.{span.pageNumber}</span>
                        <span className="span-text">{span.text}</span>
                      </button>
                    ))}
                  </div>
                ))}
            </section>
          )}
        </div>
      )}
    </article>
  )
}

interface Props {
  papers: Paper[]
  loading: boolean
  error: string
  graph: GraphState | null
  filtering: boolean
  matchingIds: Set<number>
  onReload: () => void
  onRefreshGraph: () => void
  onRead: (target: ReadingTarget) => void
  onUpload: () => void
  onNewPaper: () => void
  onPaperDeleted: (id: number) => void
  onError: (title: string, detail: string) => void
  onNotice: (title: string, detail?: string) => void
}

/** 文献与证据段落库：文献列表、主张、PDF 切分段落，一键跳读右侧原文。 */
export function LibraryView(props: Props) {
  const { papers, loading, error, graph, filtering, matchingIds, onReload, onRefreshGraph, onRead, onUpload, onNewPaper,
    onPaperDeleted, onError, onNotice } = props
  return (
    <div className="library">
      <div className="library-head">
        <h2 className="library-title">文献与证据段落库</h2>
        <span className="library-count">{papers.length} 篇文献</span>
        <div className="library-actions">
          <button className="btn" onClick={onNewPaper}><Plus />手动新增论文</button>
          <button className="btn btn-primary" onClick={onUpload}>上传 PDF</button>
        </div>
      </div>
      {loading && papers.length === 0 && <p className="library-state" role="status">正在加载论文列表…</p>}
      {error && (
        <div className="library-state" role="alert">
          <strong>论文列表加载失败</strong>
          <p>{error}</p>
          <button className="btn btn-sm" onClick={onReload}>重新加载</button>
        </div>
      )}
      {!loading && !error && papers.length === 0 && (
        <div className="library-state">
          <strong>当前课题暂无论文</strong>
          <p>上传 PDF 后会自动切分原文段落；也可以先手动录入一篇论文的题录信息。</p>
          <div className="inspector-actions">
            <button className="btn btn-primary" onClick={onUpload}>上传 PDF</button>
            <button className="btn" onClick={onNewPaper}>手动新增论文</button>
          </div>
        </div>
      )}
      {papers.length > 0 && (
        <div className="paper-list">
          {papers.map((paper, index) => (
            <PaperItem key={paper.id} paper={paper} defaultOpen={index === 0}
              claims={graph?.edges.filter(edge => edge.paperId === paper.id) ?? []}
              filtering={filtering} matchingIds={matchingIds} onRead={onRead}
              onChanged={onRefreshGraph} onDeleted={onPaperDeleted} onError={onError} onNotice={onNotice} />
          ))}
        </div>
      )}
    </div>
  )
}
