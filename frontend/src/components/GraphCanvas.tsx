import { useState } from 'react'
import { Background, BackgroundVariant, BaseEdge, Controls, MarkerType, Position, ReactFlow,
  type Edge, type EdgeProps, type Node, type XYPosition } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { GraphEdge, GraphSelection, GraphState } from '../types/graph'

type ClaimLine = Edge<{ offset: number }, 'claim'>
const symbols: Record<string, string> = { INCREASE: '↑', DECREASE: '↓', NO_CHANGE: '—', UNKNOWN: '?' }

function ClaimPath({ id, sourceX, sourceY, targetX, targetY, data, ...props }: EdgeProps<ClaimLine>) {
  const x = (sourceX + targetX) / 2
  const y = (sourceY + targetY) / 2
  const offset = data?.offset ?? 0
  const path = `M ${sourceX} ${sourceY} Q ${x} ${y + 2 * offset} ${targetX} ${targetY}`
  return <BaseEdge id={id} path={path} labelX={x} labelY={y + offset} label={props.label}
    style={props.style} markerEnd={props.markerEnd} interactionWidth={18} labelBgPadding={[5, 3]} />
}
const edgeTypes = { claim: ClaimPath }

interface Props {
  graph: GraphState
  matchingIds: Set<number>
  selection: GraphSelection
  onSelect: (selection: GraphSelection) => void
  onReadEdge: (edge: GraphEdge) => void
}

export default function GraphCanvas({ graph, matchingIds, selection, onSelect, onReadEdge }: Props) {
  // 拖动坐标仅影响本次画布布局；节点、连线和徽章始终来自服务端。
  const [positions, setPositions] = useState<Record<string, XYPosition>>({})
  const rows = { INDEPENDENT: 0, DEPENDENT: 0 }
  const nodes: Node[] = graph.nodes.map(node => {
    const left = node.role === 'INDEPENDENT'
    const id = String(node.id)
    const row = rows[node.role]++
    return {
      id, type: left ? 'input' : 'output',
      sourcePosition: Position.Right, targetPosition: Position.Left,
      position: positions[id] ?? { x: node.posX ?? (left ? 0 : 510), y: node.posY ?? row * 170 },
      selected: selection?.kind === 'node' && selection.id === node.id,
      ariaLabel: node.name,
      data: { label: <div className="variable-card">
        <span>{left ? '自变量' : '因变量'} · {node.claimCount} 条主张</span><strong>{node.name}</strong>
        {node.tensionTypes.includes('APPARENT_CONTRADICTION') && <small>⚡ 表象矛盾</small>}
        {node.tensionTypes.includes('METRIC_MISMATCH') && <small>📐 {left ? '测量口径错位' : '疑似口径混同 · 建议拆分'}</small>}
        {node.tensionTypes.includes('UNCERTAIN') && <small>❓ 不确定</small>}
      </div> },
    }
  })

  const groups = new Map<string, GraphEdge[]>()
  for (const edge of graph.edges) {
    if (edge.sourceNodeId === null || edge.targetNodeId === null) continue
    const key = `${edge.sourceNodeId}-${edge.targetNodeId}`
    const group = groups.get(key)
    if (group) group.push(edge)
    else groups.set(key, [edge])
  }
  const edges: ClaimLine[] = [...groups.values()].flatMap(group => group.map((e, index) => {
    const matched = matchingIds.has(e.claimId)
    const selected = selection?.kind === 'edge' && selection.id === e.claimId
    const color = matched ? '#111111' : '#999999'
    const metric = e.metric.length > 14 ? e.metric.slice(0, 14) + '…' : e.metric || '指标待核查'
    const label = `${e.paperAuthors} (${e.paperYear}) · ${symbols[e.direction] ?? '?'} ${metric}`
    return {
      id: String(e.claimId), type: 'claim', source: String(e.sourceNodeId), target: String(e.targetNodeId),
      data: { offset: (index - (group.length - 1) / 2) * 44 }, label, ariaLabel: label, selected,
      markerEnd: { type: MarkerType.ArrowClosed, color },
      className: matched ? 'claim-edge' : 'claim-edge muted-edge',
      style: { stroke: color, strokeWidth: selected ? 3 : 1.6, strokeDasharray: matched ? undefined : '6 5' },
    }
  }))
  return <section className="graph-section panel" aria-label="实证关系图谱">
    <div className="section-heading"><h2>实证关系图谱</h2><span className="hint">{nodes.length} 个节点 · {edges.length} 条连线</span></div>
    {edges.length < graph.edges.length && <p className="hint">有 {graph.edges.length - edges.length} 条主张尚未关联完整节点，可在下方选择查看。</p>}
    <div className="graph-canvas">
      {nodes.length === 0 && <p className="graph-empty">暂无变量节点</p>}
      <ReactFlow<Node, ClaimLine> key={nodes.map(n => n.id).join(',')} nodes={nodes} edges={edges} edgeTypes={edgeTypes}
        fitView fitViewOptions={{ padding: 0.12, maxZoom: 1.1 }} minZoom={0.25} nodesConnectable={false}
        deleteKeyCode={null} onNodesChange={changes => {
          const moves = changes.toArray().filter(c => c.type === 'position')
          if (moves.length) setPositions(prev => {
            const next = { ...prev }
            for (const move of moves) if (move.position) next[move.id] = move.position
            return next
          })
        }}
        onNodeClick={(_, n) => onSelect({ kind: 'node', id: Number(n.id) })}
        onEdgeClick={(_, e) => {
          const claim = graph.edges.find(c => c.claimId === Number(e.id))
          if (claim) onReadEdge(claim)
        }} onPaneClick={() => onSelect(null)}>
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#cecece" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  </section>
}
