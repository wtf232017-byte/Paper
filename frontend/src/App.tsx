import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { addClaim, deletePaper, getPapers, getSpans } from './api/paperApi'
import { getGraph } from './api/graphApi'
import { listCards } from './api/gapCardApi'
import AiAnalysisPanel from './components/AiAnalysisPanel'
import GapCardDrawer from './components/GapCardDrawer'
import type { GapCard } from './types/ai'
import { errorMessage } from './api/request'
import ComparisonPanel from './components/ComparisonPanel'
import CurationToolbar from './components/CurationToolbar'
import ScopeLensBar from './components/ScopeLensBar'
import PaperForm from './components/PaperForm'
import WorkspaceBar from './components/WorkspaceBar'
import EvidenceLink from './components/EvidenceLink'
import PdfUploadButton from './components/PdfUploadButton'
import PdfViewer from './components/PdfViewer'
import type { EvidenceSpan, Paper, ReadingTarget } from './types/paper'
import type { GraphEdge, GraphSelection, GraphState } from './types/graph'
import type { Workspace } from './types/workspace'
import './App.css'

const GraphCanvas = lazy(() => import('./components/GraphCanvas'))

interface PaperCardProps {
  paper: Paper
  matchingIds: Set<number> | null
  onDeleted: () => void
  onClaimAdded: () => void
  claims?: GraphEdge[]
  onRead: (target: ReadingTarget) => void
}

function PaperCard({ paper, matchingIds, onDeleted, onClaimAdded, claims, onRead }: PaperCardProps) {
  const [showClaims, setShowClaims] = useState(false)
  const [addingClaim, setAddingClaim] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [spans, setSpans] = useState<EvidenceSpan[] | null>(null)

  async function toggleSpans() {
    if (spans !== null) {
      setSpans(null)
      return
    }
    setBusy(true)
    setError('')
    try {
      setSpans(await getSpans(paper.id))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await deletePaper(paper.id)
      onDeleted()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await addClaim(paper.id, {
        metric: String(fields.get('metric')),
        effectText: String(fields.get('effectText')),
        direction: String(fields.get('direction')),
        scopeTags: String(fields.get('scopeTags')),
      })
      setAddingClaim(false)
      onClaimAdded()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article>
      <p className="citation">{paper.authors} · {paper.year}</p>
      <h3>{paper.title}</h3>
      <p className="summary">{paper.summary}</p>
      <div className="actions">
        <button className="secondary" disabled={busy || !claims} aria-expanded={showClaims} onClick={() => setShowClaims(!showClaims)}>
          {showClaims ? '收起主张' : '查看主张'}
        </button>
        <button className="secondary" disabled={busy} aria-expanded={addingClaim} onClick={() => setAddingClaim(!addingClaim)}>新增主张</button>
        {paper.hasPdf && <button className="secondary" disabled={busy} aria-expanded={spans !== null} onClick={toggleSpans}>
          {spans === null ? '查看原文段落' : '收起原文段落'}
        </button>}
        <button className="delete" disabled={busy} onClick={remove}>删除</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {addingClaim && (
        <form onSubmit={submitClaim}>
          <label>测量指标<input name="metric" /></label>
          <label>原始效应文本<textarea name="effectText" rows={2} /></label>
          <label>方向<select name="direction" defaultValue="UNKNOWN">
            {['INCREASE', 'DECREASE', 'NO_CHANGE', 'UNKNOWN'].map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>实验条件（逗号分隔）<input name="scopeTags" /></label>
          <button disabled={busy}>保存主张</button>
        </form>
      )}
      {showClaims && claims && (
        <section className="claims" aria-label="关联研究主张">
          {claims.length === 0 && <p>暂无关联主张</p>}
          {claims.map(claim => (
            <dl key={claim.id} className={matchingIds && !matchingIds.has(claim.id) ? 'faded' : undefined}>
              <dt>指标</dt><dd>{claim.metric || '未提供'}</dd>
              <dt>原始效应</dt><dd>{claim.effectText || '未提供'}</dd>
              <dt>方向</dt><dd>{claim.direction}</dd>
              <dt>条件</dt><dd>{claim.scopeTags || '未提供'}</dd>
              <dt>原文</dt><dd><EvidenceLink claim={claim} onRead={onRead} /></dd>
            </dl>
          ))}
        </section>
      )}
      {spans !== null && <section className="spans" aria-label="原文段落">
        {spans.length === 0 ? <>
          <p className="hint">未提取到可选中文本（可能为扫描版 PDF），标记为待核查</p>
          <button className="secondary" onClick={() => onRead({ paperId: paper.id, title: paper.title, pageNumber: 1, bboxes: [] })}>打开 PDF</button>
        </> : <ul>{spans.map(span => (
          <li key={span.id}><button className="span-link" onClick={() => onRead({
            paperId: paper.id, title: paper.title, pageNumber: span.pageNumber, bboxes: span.bboxes,
          })}>
            <strong>p.{span.pageNumber}</strong> {span.text.slice(0, 100)}{span.text.length > 100 ? '…' : ''}
          </button></li>
        ))}</ul>}
      </section>}
    </article>
  )
}

function WorkspacePapers({ workspace, onRead, onPaperDeleted }: {
  workspace: Workspace
  onRead: (target: ReadingTarget | null) => void
  onPaperDeleted: (id: number) => void
}) {
  const [papers, setPapers] = useState<Paper[]>([])
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [graph, setGraph] = useState<GraphState | null>(null)
  const [graphError, setGraphError] = useState('')
  const [selection, setSelection] = useState<GraphSelection>(null)
  const graphRequest = useRef(0)
  const [selectedScopes, setSelectedScopes] = useState<string[]>([])
  const [cards, setCards] = useState<GapCard[] | null>(null)
  const [cardsError, setCardsError] = useState('')
  const [cardsRevision, setCardsRevision] = useState(0)
  const [drawer, setDrawer] = useState<{ initialScopes: string[] | null } | null>(null)

  useEffect(() => {
    let active = true
    setCardsError('')
    listCards(workspace.id).then(list => { if (active) setCards(list) })
      .catch(cause => { if (active) setCardsError(errorMessage(cause)) })
    return () => { active = false }
  }, [workspace.id, cardsRevision])

  const acceptGraph = useCallback((next: GraphState) => {
    graphRequest.current++
    setGraphError('')
    setGraph(next)
    setSelectedScopes(tags => tags.filter(tag => next.availableScopeTags.includes(tag)))
    setSelection(picked => {
      if (picked?.kind === 'node' && !next.nodes.some(n => n.id === picked.id)) return null
      if (picked?.kind === 'edge' && !next.edges.some(e => e.claimId === picked.id)) return null
      return picked
    })
  }, [])

  const refreshGraph = useCallback(async () => {
    const request = ++graphRequest.current
    setGraphError('')
    try {
      const next = await getGraph(workspace.id)
      if (request === graphRequest.current) acceptGraph(next)
    } catch (cause) {
      if (request === graphRequest.current) setGraphError(errorMessage(cause))
    }
  }, [workspace.id, acceptGraph])

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
    void refreshGraph()
  }, [refreshGraph])

  useEffect(() => {
    void refreshGraph()
    return () => { graphRequest.current++ }
  }, [refreshGraph])

  const matchingIds = new Set(graph?.edges
    .filter(claim => selectedScopes.every(tag => claim.scopeList.includes(tag)))
    .map(claim => claim.claimId))

  function readEdge(edge: GraphEdge) {
    setSelection({ kind: 'edge', id: edge.claimId })
    onRead(edge.paperHasPdf && edge.evidencePageNumber && edge.evidenceBboxes?.length ? {
      paperId: edge.paperId, title: edge.paperTitle, pageNumber: edge.evidencePageNumber, bboxes: edge.evidenceBboxes,
    } : null)
  }

  useEffect(() => {
    // 切换课题或再次刷新后，忽略旧请求的结果。
    let current = true
    async function load() {
      try {
        const list = await getPapers(workspace.id)
        if (current) setPapers(list)
      } catch (cause) {
        if (current) setError(errorMessage(cause))
      } finally {
        if (current) setLoading(false)
      }
    }
    void load()
    return () => { current = false }
  }, [workspace.id, revision])

  return (
    <section aria-label="课题论文">
      <header>
        <div><h1>{workspace.name}</h1>
          {workspace.description && <p className="description">{workspace.description}</p>}
        </div>
        <button className="secondary" onClick={refresh} disabled={loading}>刷新论文列表</button>
        <button className="secondary" aria-haspopup="dialog" onClick={() => setDrawer({ initialScopes: null })}>
          开题研究问题卡 ({cards?.length ?? '…'})
        </button>
      </header>
      {drawer && <GapCardDrawer workspaceId={workspace.id} cards={cards} listError={cardsError}
        selectedScopes={selectedScopes} initialScopes={drawer.initialScopes} onClose={() => setDrawer(null)}
        reload={() => setCardsRevision(n => n + 1)}
        onSaved={saved => setCards(list => [saved, ...(list ?? []).filter(card => card.id !== saved.id)])}
        onDeleted={id => setCards(list => list?.filter(card => card.id !== id) ?? null)} />}
      {graphError && <p className="error" role="alert">图谱加载失败（{graphError}） <button className="secondary" onClick={refreshGraph}>重新加载图谱</button></p>}
      {!graph && !graphError && <p role="status">正在加载关系图谱...</p>}
      {graph && <>
        <ScopeLensBar tags={graph.availableScopeTags} selectedScopes={selectedScopes} onChange={setSelectedScopes} />
        <Suspense fallback={<p role="status">正在加载关系画布...</p>}>
          <GraphCanvas graph={graph} matchingIds={matchingIds} selection={selection} onSelect={setSelection} onReadEdge={readEdge} />
        </Suspense>
        <CurationToolbar graph={graph} selection={selection} onSelect={setSelection} onCommit={acceptGraph} />
        <ComparisonPanel analysis={{ ...graph, claims: graph.edges }} matchingIds={matchingIds} filtering={selectedScopes.length > 0}
          onRead={onRead} onDraftGap={() => setDrawer({ initialScopes: selectedScopes })} />
      </>}
      <h2>课题论文</h2>
      <div className="paper-entry">
        <PdfUploadButton workspaceId={workspace.id} onUploaded={refresh} />
        <PaperForm workspaceId={workspace.id} onCreated={refresh} />
      </div>
      <AiAnalysisPanel workspaceId={workspace.id} onCompleted={refresh} />
      {loading && <p role="status">正在加载论文列表...</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!loading && !error && (papers.length === 0 ? <p>当前课题暂无论文</p> : (
        <div className="papers" aria-label="论文列表">
          {papers.map(paper => <PaperCard key={paper.id} paper={paper} onDeleted={() => { onPaperDeleted(paper.id); refresh() }}
            claims={graph?.edges.filter(edge => edge.paperId === paper.id)} onRead={onRead}
            matchingIds={selectedScopes.length ? matchingIds : null} onClaimAdded={refreshGraph} />)}
        </div>
      ))}
    </section>
  )
}

export default function App() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [resetCount, setResetCount] = useState(0)
  const [target, setTarget] = useState<ReadingTarget | null>(null)
  return (
    <main className="workbench">
      <div className="research-column">
        <WorkspaceBar selected={workspace} onSelect={next => {
          if (workspace?.id !== next?.id) setTarget(null)
          setWorkspace(next)
        }} onReset={() => { setTarget(null); setResetCount(n => n + 1) }} />
        {workspace && <WorkspacePapers key={`${workspace.id}-${resetCount}`} workspace={workspace}
          onRead={setTarget}
          onPaperDeleted={id => setTarget(current => current?.paperId === id ? null : current)} />}
      </div>
      <PdfViewer target={target} />
    </main>
  )
}
