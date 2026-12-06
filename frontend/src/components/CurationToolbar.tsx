import { useState, type FormEvent } from 'react'
import { mergeNodes, splitNode, undo, updateClaimScope } from '../api/graphApi'
import { errorMessage } from '../api/request'
import type { GraphEdge, GraphSelection, GraphState, VariableNode } from '../types/graph'

type Save = (action: () => Promise<GraphState>) => void

function SplitForm({ workspaceId, node, claims, save }: {
  workspaceId: number; node: VariableNode; claims: GraphEdge[]; save: Save
}) {
  const [chosen, setChosen] = useState<number[]>([])
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    save(() => splitNode(workspaceId, {
      nodeId: node.id, moveClaimIds: chosen,
      newNodeName: String(data.get('newNodeName')).trim(),
      renameOriginalNode: String(data.get('renameOriginalNode')).trim() || undefined,
    }))
  }
  return <form onSubmit={submit} aria-label="拆分节点">
    <h3>拆分节点 · {node.name}</h3>
    <p className="hint">勾选要移到新节点的主张，原节点至少保留一条。</p>
    {claims.map(claim => <label className="claim-option" key={claim.claimId}>
      <input type="checkbox" checked={chosen.includes(claim.claimId)} onChange={event =>
        setChosen(event.target.checked ? [...chosen, claim.claimId] : chosen.filter(id => id !== claim.claimId))} />
      <span><strong>{claim.metric || '未提供指标'}</strong> · {claim.effectText || '未提供效应文本'}
        <small>{claim.paperTitle}（{claim.paperYear}）</small></span>
    </label>)}
    <div className="form-row">
      <label>新节点名称<input name="newNodeName" required pattern=".*\S.*" /></label>
      <label>原节点新名称（可选）<input name="renameOriginalNode" /></label>
    </div>
    <button disabled={!chosen.length || chosen.length === claims.length}>确认拆分</button>
  </form>
}

function MergeForm({ workspaceId, candidates, initialSource, save }: {
  workspaceId: number; candidates: VariableNode[]; initialSource: number; save: Save
}) {
  const [sourceId, setSourceId] = useState(initialSource)
  const source = candidates.find(n => n.id === sourceId) ?? candidates[0]
  const targets = candidates.filter(n => n.role === source.role && n.id !== source.id)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    save(() => mergeNodes(workspaceId, { sourceNodeId: source.id, targetNodeId: Number(data.get('targetNodeId')),
      mergedName: String(data.get('mergedName')).trim() || undefined }))
  }
  return <details><summary>合并节点</summary>
    <form aria-label="合并节点" onSubmit={submit}>
      <div className="form-row">
        <label>被合并节点<select value={source.id} onChange={e => setSourceId(Number(e.target.value))}>
          {candidates.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select></label>
        <label>保留目标节点<select key={source.id} name="targetNodeId">
          {targets.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select></label>
      </div>
      <label>合并后名称（可选）<input name="mergedName" /></label>
      <button>确认合并</button>
    </form>
  </details>
}

interface Props {
  graph: GraphState
  selection: GraphSelection
  onSelect: (selection: GraphSelection) => void
  onCommit: (graph: GraphState) => void
}

export default function CurationToolbar({ graph, selection, onSelect, onCommit }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const node = selection?.kind === 'node' ? graph.nodes.find(n => n.id === selection.id) : undefined
  const edge = selection?.kind === 'edge' ? graph.edges.find(e => e.claimId === selection.id) : undefined
  const claims = node ? graph.edges.filter(e => e.targetNodeId === node.id) : []
  const candidates = graph.nodes.filter(n => graph.nodes.some(other => other.id !== n.id && other.role === n.role))
  const sourceId = candidates.find(n => n.id === node?.id)?.id ?? candidates[0]?.id
  const revision = graph.recentLogs[0]?.id ?? 0

  async function save(action: () => Promise<GraphState>) {
    setBusy(true)
    setError('')
    try { onCommit(await action()) }
    catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }

  return <section className="curation panel" aria-label="人工修订">
    <fieldset disabled={busy} aria-busy={busy}>
      <div className="section-heading"><h2>人工修订</h2>
        <button disabled={!graph.undoCount} onClick={() => save(() => undo(graph.workspaceId))}>撤销 Undo ({graph.undoCount})</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {node && <p className="hint">已选节点 · {node.name}（{node.claimCount} 条主张）</p>}
      {node?.role === 'DEPENDENT' && claims.length >= 2 &&
        <SplitForm key={node.id + ':' + revision} workspaceId={graph.workspaceId} node={node} claims={claims} save={save} />}
      {sourceId !== undefined && <MergeForm key={sourceId + ':' + revision} workspaceId={graph.workspaceId}
        candidates={candidates} initialSource={sourceId} save={save} />}
      {graph.edges.length > 0 && <label className="claim-select">编辑实验条件
        <select value={edge?.claimId ?? ''} onChange={e => onSelect(e.target.value ? { kind: 'edge', id: Number(e.target.value) } : null)}>
          <option value="">选择主张或点击画布连线</option>
          {graph.edges.map(e => <option key={e.claimId} value={e.claimId}>{e.paperAuthors} ({e.paperYear}) · {e.metric || '未提供指标'} · {e.effectText || '未提供效应文本'}</option>)}
        </select>
      </label>}
      {edge && <form key={edge.claimId + ':' + edge.scopeTags} aria-label="修改实验条件" onSubmit={event => {
        event.preventDefault()
        const tags = String(new FormData(event.currentTarget).get('scopeTags')).trim()
        save(() => updateClaimScope(edge.claimId, tags))
      }}>
        {(!edge.paperHasPdf || !edge.evidencePageNumber || !edge.evidenceBboxes?.length) && <span className="unverified">待核查（无原文定位）</span>}
        <label>实验条件（逗号分隔）<input name="scopeTags" defaultValue={edge.scopeTags ?? ''} /></label>
        <button>保存实验条件</button>
      </form>}
      <details className="audit"><summary>最近修订记录（{graph.recentLogs.length}）</summary>
        {graph.recentLogs.length ? <ol>{graph.recentLogs.map(log => <li key={log.id}>
          <strong>{log.summary}</strong><small>{log.actionType} · <time dateTime={log.createdAt}>{log.createdAt}</time></small>
        </li>)}</ol> : <p className="hint">暂无修订记录</p>}
      </details>
    </fieldset>
  </section>
}
