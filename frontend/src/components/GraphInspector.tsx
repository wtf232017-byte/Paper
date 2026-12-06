import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { mergeNodes, splitNode, updateClaimScope } from '../api/graphApi'
import type { GraphEdge, GraphSelection, GraphState, VariableNode } from '../types/graph'
import type { ReadingTarget } from '../types/paper'
import { DirectionTag, EvidenceButton, ScopeTags } from './ui/Marks'

export type Commit = (action: () => Promise<GraphState>, success: string) => Promise<boolean>

interface Props {
  graph: GraphState
  selection: GraphSelection
  onClose: () => void
  onCommit: Commit
  onRead: (target: ReadingTarget) => void
}

function SplitForm({ graph, node, claims, onCommit }: { graph: GraphState; node: VariableNode; claims: GraphEdge[]; onCommit: Commit }) {
  const [chosen, setChosen] = useState<number[]>([])
  const [newName, setNewName] = useState('')
  const [rename, setRename] = useState('')
  const [busy, setBusy] = useState(false)
  const valid = chosen.length > 0 && chosen.length < claims.length && newName.trim().length > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    await onCommit(
      () => splitNode(graph.workspaceId, {
        nodeId: node.id,
        moveClaimIds: chosen,
        newNodeName: newName.trim(),
        renameOriginalNode: rename.trim() || undefined,
      }),
      `已从「${node.name}」拆出「${newName.trim()}」`,
    )
    setBusy(false)
  }

  return (
    <form className="split-form" aria-label="拆分节点" onSubmit={submit}>
      <div className="split-form-claims">
        <p className="hint">勾选要移到新节点的主张，原节点至少保留一条。</p>
        <div className="claim-picks">
          {claims.map(claim => (
            <label className="check claim-pick" key={claim.claimId}>
              <input type="checkbox" disabled={busy} checked={chosen.includes(claim.claimId)} onChange={event =>
                setChosen(event.target.checked ? [...chosen, claim.claimId] : chosen.filter(id => id !== claim.claimId))} />
              <span>
                <span className="pick-metric">{claim.metric || '未提供指标'}</span> · {claim.effectText || '未提供效应文本'}
                <small>{claim.paperTitle}（{claim.paperYear}）</small>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="split-form-fields">
        <label className="field">
          <span>新节点名称</span>
          <input className="input" value={newName} disabled={busy} placeholder="例如：开发效率（完成耗时）" onChange={event => setNewName(event.target.value)} />
        </label>
        <label className="field">
          <span>原节点新名称（可选）</span>
          <input className="input" value={rename} disabled={busy} onChange={event => setRename(event.target.value)} />
        </label>
        <div className="inspector-actions">
          <button className="btn btn-primary" disabled={busy || !valid}>确认拆分</button>
          {chosen.length === claims.length && <span className="error-text">原节点至少保留 1 条主张</span>}
        </div>
      </div>
    </form>
  )
}

function MergeForm({ graph, node, onCommit }: { graph: GraphState; node: VariableNode; onCommit: Commit }) {
  const targets = graph.nodes.filter(item => item.role === node.role && item.id !== node.id)
  const [targetId, setTargetId] = useState(targets[0]?.id ?? 0)
  const [mergedName, setMergedName] = useState('')
  const [busy, setBusy] = useState(false)

  if (targets.length === 0) {
    return <p className="hint">没有其他{node.role === 'INDEPENDENT' ? '自变量' : '因变量'}节点可与此节点合并。</p>
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    await onCommit(
      () => mergeNodes(graph.workspaceId, { sourceNodeId: node.id, targetNodeId: targetId, mergedName: mergedName.trim() || undefined }),
      `已将「${node.name}」合并到目标节点`,
    )
    setBusy(false)
  }

  return (
    <form className="merge-form" aria-label="合并节点" onSubmit={submit}>
      <label className="field">
        <span>保留的目标节点</span>
        <select className="select" value={targetId} disabled={busy} onChange={event => setTargetId(Number(event.target.value))}>
          {targets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="field">
        <span>合并后名称（可选）</span>
        <input className="input" value={mergedName} disabled={busy} onChange={event => setMergedName(event.target.value)} />
      </label>
      <button className="btn btn-primary" disabled={busy}>确认合并</button>
      <p className="hint">当前节点的全部主张会并入目标节点，当前节点随之移除。</p>
    </form>
  )
}

function NodeInspector({ graph, node, onCommit }: { graph: GraphState; node: VariableNode; onCommit: Commit }) {
  const claims = graph.edges.filter(edge => edge.targetNodeId === node.id)
  const canSplit = node.role === 'DEPENDENT' && claims.length >= 2
  const [tab, setTab] = useState<'split' | 'merge'>(canSplit ? 'split' : 'merge')
  const revision = graph.recentLogs[0]?.id ?? 0

  return (
    <div className="node-inspector">
      <div className="segmented" role="group" aria-label="修订方式">
        <button aria-pressed={tab === 'split'} onClick={() => setTab('split')}>拆分</button>
        <button aria-pressed={tab === 'merge'} onClick={() => setTab('merge')}>合并</button>
      </div>
      {tab === 'split'
        ? canSplit
          ? <SplitForm key={`${node.id}:${revision}`} graph={graph} node={node} claims={claims} onCommit={onCommit} />
          : (
            <p className="hint">
              {node.role !== 'DEPENDENT'
                ? '拆分用于把混在一起的因变量口径分开；自变量节点不参与拆分。'
                : '该节点只有 1 条主张，拆分至少需要 2 条。'}
            </p>
          )
        : <MergeForm key={`${node.id}:${revision}`} graph={graph} node={node} onCommit={onCommit} />}
    </div>
  )
}

function EdgeInspector({ graph, edge, onCommit, onRead }: { graph: GraphState; edge: GraphEdge; onCommit: Commit; onRead: Props['onRead'] }) {
  const [scopeTags, setScopeTags] = useState(edge.scopeTags ?? '')
  const [busy, setBusy] = useState(false)
  const changed = scopeTags.trim() !== (edge.scopeTags ?? '').trim()

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    await onCommit(() => updateClaimScope(edge.claimId, scopeTags.trim()), '实验条件已更新')
    setBusy(false)
  }

  return (
    <div className="edge-inspector">
      <dl className="fact-list">
        <div className="fact fact-wide">
          <dt>论文</dt>
          <dd>{edge.paperTitle}（{edge.paperAuthors}，<span className="num">{edge.paperYear}</span>）</dd>
        </div>
        <div className="fact">
          <dt>测量指标</dt>
          <dd>{edge.metric || <span className="cell-empty">未提供</span>}</dd>
        </div>
        <div className="fact">
          <dt>方向</dt>
          <dd><DirectionTag direction={edge.direction} /></dd>
        </div>
        <div className="fact fact-wide">
          <dt>原始效应文本</dt>
          <dd className="is-verbatim">{edge.effectText || <span className="cell-empty">未提供</span>}</dd>
        </div>
        <div className="fact">
          <dt>当前实验条件</dt>
          <dd><ScopeTags tags={edge.scopeList} /></dd>
        </div>
        <div className="fact">
          <dt>原文定位</dt>
          <dd><EvidenceButton claim={edge} onRead={onRead} /></dd>
        </div>
      </dl>
      <form className="scope-form" aria-label="编辑实验条件" onSubmit={submit}>
        <label className="field">
          <span>编辑实验条件（逗号分隔）</span>
          <input className="input" value={scopeTags} disabled={busy} placeholder="例如：标准化新任务, 陌生代码库"
            onChange={event => setScopeTags(event.target.value)} />
        </label>
        <div className="inspector-actions">
          <button className="btn btn-primary" disabled={busy || !changed}>保存实验条件</button>
          <span className="hint">保存后可撤销</span>
        </div>
      </form>
    </div>
  )
}

/** 情境化浮动修订栏：只有选中节点或连线时才从画布底部滑出。 */
export function GraphInspector({ graph, selection, onClose, onCommit, onRead }: Props) {
  if (!selection) return null
  const node = selection.kind === 'node' ? graph.nodes.find(item => item.id === selection.id) : undefined
  const edge = selection.kind === 'edge' ? graph.edges.find(item => item.claimId === selection.id) : undefined
  if (!node && !edge) return null

  return (
    <aside className="inspector" aria-label={node ? '节点修订' : '主张详情'}>
      <div className="inspector-head">
        <span className="inspector-kind">
          {node ? `${node.role === 'INDEPENDENT' ? '自变量' : '因变量'}节点 · ${node.claimCount} 条主张` : '实证主张 · 连线'}
        </span>
        <strong className="inspector-title">{node ? node.name : edge?.metric || '指标待核查'}</strong>
        <button className="btn btn-ghost btn-icon btn-sm" aria-label="关闭修订栏" onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="inspector-body">
        {node
          ? <NodeInspector graph={graph} node={node} onCommit={onCommit} />
          : edge && <EdgeInspector key={`${edge.claimId}:${edge.scopeTags}`} graph={graph} edge={edge} onCommit={onCommit} onRead={onRead} />}
      </div>
    </aside>
  )
}
