import { useEffect, useState } from 'react'
import { deletePaper, getClaims, getPapers } from './api/paperApi'
import { errorMessage } from './api/request'
import PaperForm from './components/PaperForm'
import WorkspaceBar from './components/WorkspaceBar'
import type { Paper } from './types/paper'
import type { EmpiricalClaim, Workspace } from './types/workspace'
import './App.css'

function PaperCard({ paper, onDeleted }: { paper: Paper; onDeleted: () => void }) {
  const [claims, setClaims] = useState<EmpiricalClaim[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function toggleClaims() {
    if (claims !== null) {
      setClaims(null)
      return
    }
    setBusy(true)
    setError('')
    try {
      setClaims(await getClaims(paper.id))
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

  return (
    <article>
      <p className="citation">{paper.authors} · {paper.year}</p>
      <h2>{paper.title}</h2>
      <p className="summary">{paper.summary}</p>
      <div className="actions">
        <button className="secondary" disabled={busy} aria-expanded={claims !== null} onClick={toggleClaims}>
          {claims === null ? '查看主张' : '收起主张'}
        </button>
        <button className="delete" disabled={busy} onClick={remove}>删除</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {claims !== null && (
        <section className="claims" aria-label="关联研究主张">
          {claims.length === 0 && <p>暂无关联主张</p>}
          {claims.map(claim => (
            <dl key={claim.id}>
              <dt>指标</dt><dd>{claim.metric}</dd>
              <dt>原始效应</dt><dd>{claim.effectText}</dd>
              <dt>方向</dt><dd>{claim.direction}</dd>
              <dt>条件</dt><dd>{claim.scopeTags || '未提供'}</dd>
            </dl>
          ))}
        </section>
      )}
    </article>
  )
}

function WorkspacePapers({ workspace }: { workspace: Workspace }) {
  const [papers, setPapers] = useState<Paper[]>([])
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function refresh() {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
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
      </header>
      <PaperForm workspaceId={workspace.id} onCreated={refresh} />
      {loading && <p role="status">正在加载论文列表...</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!loading && !error && (papers.length === 0 ? <p>当前课题暂无论文</p> : (
        <div className="papers" aria-label="论文列表">
          {papers.map(paper => <PaperCard key={paper.id} paper={paper} onDeleted={refresh} />)}
        </div>
      ))}
    </section>
  )
}

export default function App() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [resetCount, setResetCount] = useState(0)
  return (
    <main>
      <WorkspaceBar selected={workspace} onSelect={setWorkspace} onReset={() => setResetCount(n => n + 1)} />
      {workspace && <WorkspacePapers key={`${workspace.id}-${resetCount}`} workspace={workspace} />}
    </main>
  )
}
