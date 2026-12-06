import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Background, BackgroundVariant, BaseEdge, EdgeLabelRenderer, Handle, MarkerType, Panel, Position,
  ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps, type Node, type NodeProps, type XYPosition,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Scan, ZoomIn, ZoomOut } from 'lucide-react'
import type { GraphEdge, GraphSelection, GraphState, VariableNode } from '../types/graph'
import { DIRECTION_META } from './ui/Marks'

type VariableData = { node: VariableNode; faded: boolean }
type VariableFlowNode = Node<VariableData, 'variable'>
type ClaimData = { offset: number; claim: GraphEdge; matched: boolean; onPick: (claim: GraphEdge) => void }
type ClaimLine = Edge<ClaimData, 'claim'>

const COLUMN_GAP = 460
const ROW_GAP = 176
const EDGE_GAP = 44

function VariableCard({ data }: NodeProps<VariableFlowNode>) {
  const { node, faded } = data
  const independent = node.role === 'INDEPENDENT'
  return (
    <div className={`vnode${faded ? ' is-faded' : ''}`}>
      {!independent && <Handle type="target" position={Position.Left} isConnectable={false} />}
      <span className="vnode-role">{independent ? '自变量' : '因变量'}</span>
      <strong className="vnode-name">{node.name}</strong>
      <div className="vnode-foot">
        <span className="vnode-count">{node.claimCount} 条主张</span>
        {node.tensionTypes.includes('APPARENT_CONTRADICTION') && <span className="tag tag-solid">表象矛盾</span>}
        {node.tensionTypes.includes('METRIC_MISMATCH') && (
          <span className="tag">{independent ? '口径错位' : '疑似口径混同'}</span>
        )}
        {node.tensionTypes.includes('UNCERTAIN') && <span className="tag tag-dashed">不确定</span>}
      </div>
      {independent && <Handle type="source" position={Position.Right} isConnectable={false} />}
    </div>
  )
}

/** 弧形连线 + 白底标签；点击连线或标签都会定位右侧原文。 */
function ClaimPath({ id, sourceX, sourceY, targetX, targetY, data, selected, markerEnd, style }: EdgeProps<ClaimLine>) {
  const offset = data?.offset ?? 0
  const x = (sourceX + targetX) / 2
  const y = (sourceY + targetY) / 2
  const path = `M ${sourceX} ${sourceY} Q ${x} ${y + 2 * offset} ${targetX} ${targetY}`
  const claim = data?.claim
  const Icon = claim ? (DIRECTION_META[claim.direction] ?? DIRECTION_META.UNKNOWN).Icon : null
  return (
    <>
      <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} interactionWidth={20} />
      {claim && data && (
        <EdgeLabelRenderer>
          <div
            className={`edge-label${selected ? ' is-selected' : ''}${data.matched ? '' : ' is-muted'}`}
            style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y + offset}px)` }}
            title={`${claim.metric || '指标待核查'} · ${claim.effectText || '效应文本待核查'}`}
            onClick={() => data.onPick(claim)}
          >
            <span className="edge-who">{claim.paperAuthors} <span className="edge-year">({claim.paperYear})</span></span>
            {Icon && <Icon />}
            <span className="edge-metric">{claim.metric || '指标待核查'}</span>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

const nodeTypes = { variable: VariableCard }
const edgeTypes = { claim: ClaimPath }

interface Props {
  graph: GraphState
  matchingIds: Set<number>
  filtering: boolean
  selection: GraphSelection
  /** 修订栏当前高度（0 表示未打开）：打开时图谱只适配到它上方的区域。 */
  inspectedHeight: number
  onSelect: (selection: GraphSelection) => void
  onPickEdge: (edge: GraphEdge) => void
  onUpload: () => void
  onAnalyze: () => void
}

function Flow({ graph, matchingIds, filtering, selection, inspectedHeight, onSelect, onPickEdge, onUpload, onAnalyze }: Props) {
  // 拖动坐标与测量尺寸仅影响本次画布渲染；必须保留 measured，否则 React Flow v13 每次重绘会清空尺寸触发整图隐藏闪烁。
  type NodeLayout = { position?: XYPosition; measured?: { width?: number; height?: number }; dragging?: boolean }
  const [layouts, setLayouts] = useState<Record<string, NodeLayout>>({})
  const { fitView, zoomIn, zoomOut } = useReactFlow()
  const container = useRef<HTMLDivElement>(null)
  // 用户手动平移、缩放或拖动节点后，不再自动重新适配；点「适应视图」可恢复。
  const touched = useRef(false)
  const mounted = useRef(false)
  // 修订栏打开时，把图谱适配到它上方的可见区域。
  const padding = useMemo(() => ({
    top: '10%',
    left: '10%',
    right: '10%',
    bottom: inspectedHeight ? `${inspectedHeight + 20}px` as const : '10%',
  } as const), [inspectedHeight])
  const fit = useCallback((duration: number) => {
    void fitView({ padding, maxZoom: 1, duration })
  }, [fitView, padding])

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    if (!touched.current) fit(220)
  }, [fit])

  useEffect(() => {
    const element = container.current!
    let initial = true
    let timer: number | undefined
    const observer = new ResizeObserver(() => {
      if (initial) {
        initial = false
        return
      }
      // 拖动分割线或缩放窗口稳定后再适配，避免高频打断动画造成闪烁。
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (!touched.current) fit(180)
      }, 140)
    })
    observer.observe(element)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [fit])

  const nodes: VariableFlowNode[] = useMemo(() => {
    const rows = { INDEPENDENT: 0, DEPENDENT: 0 }
    return graph.nodes.map(node => {
      const left = node.role === 'INDEPENDENT'
      const row = rows[node.role]++
      const attached = graph.edges.filter(edge => edge.sourceNodeId === node.id || edge.targetNodeId === node.id)
      const id = String(node.id)
      const layout = layouts[id]
      return {
        id,
        type: 'variable' as const,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: layout?.position ?? {
          x: node.posX ?? (left ? 0 : COLUMN_GAP),
          y: node.posY ?? row * ROW_GAP,
        },
        measured: layout?.measured,
        dragging: layout?.dragging,
        selected: selection?.kind === 'node' && selection.id === node.id,
        ariaLabel: `${node.name}，${left ? '自变量' : '因变量'}，${node.claimCount} 条主张`,
        data: {
          node,
          faded: filtering && attached.length > 0 && !attached.some(edge => matchingIds.has(edge.claimId)),
        },
      }
    })
  }, [graph, layouts, selection, filtering, matchingIds])

  const { edges, linked } = useMemo(() => {
    const groups = new Map<string, GraphEdge[]>()
    let count = 0
    for (const edge of graph.edges) {
      if (edge.sourceNodeId === null || edge.targetNodeId === null) continue
      count++
      const key = `${edge.sourceNodeId}-${edge.targetNodeId}`
      const group = groups.get(key)
      if (group) group.push(edge)
      else groups.set(key, [edge])
    }
    const lines: ClaimLine[] = [...groups.values()].flatMap(group => group.map((edge, index) => {
      const matched = matchingIds.has(edge.claimId)
      const selected = selection?.kind === 'edge' && selection.id === edge.claimId
      const color = matched ? '#0d0d0d' : '#c4c4c4'
      return {
        id: String(edge.claimId),
        type: 'claim' as const,
        source: String(edge.sourceNodeId),
        target: String(edge.targetNodeId),
        data: { offset: (index - (group.length - 1) / 2) * EDGE_GAP, claim: edge, matched, onPick: onPickEdge },
        selected,
        ariaLabel: `${edge.paperAuthors} (${edge.paperYear}) · ${edge.metric || '指标待核查'}`,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        className: 'claim-edge',
        style: {
          stroke: color,
          strokeWidth: selected ? 2.25 : 1.25,
          strokeDasharray: matched ? undefined : '5 5',
        },
      }
    }))
    return { edges: lines, linked: count }
  }, [graph, matchingIds, selection, onPickEdge])

  return (
    <div className="graph" ref={container}>
      <ReactFlow<VariableFlowNode, ClaimLine>
        key={graph.nodes.map(node => node.id).join(',')}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding, maxZoom: 1 }}
        minZoom={0.3}
        maxZoom={1.6}
        nodesConnectable={false}
        deleteKeyCode={null}
        onMoveStart={event => { if (event) touched.current = true }}
        onNodeDragStart={() => { touched.current = true }}
        onNodesChange={changes => {
          // v13 的参数是 NodeChangeset，需要 toArray() 才能遍历；同时保留 position、dragging 与 dimensions(measured)。
          setLayouts(previous => {
            let next: Record<string, NodeLayout> | null = null
            for (const change of changes.toArray()) {
              if (change.type === 'position') {
                const cur = (next ?? previous)[change.id] ?? {}
                const pos = change.position ?? cur.position
                const dragging = typeof change.dragging === 'boolean' ? change.dragging : cur.dragging
                if (pos !== cur.position || dragging !== cur.dragging) {
                  next ??= { ...previous }
                  next[change.id] = { ...cur, position: pos, dragging }
                }
              } else if (change.type === 'dimensions' && change.dimensions) {
                const cur = (next ?? previous)[change.id] ?? {}
                const prevM = cur.measured
                if (prevM?.width !== change.dimensions.width || prevM?.height !== change.dimensions.height) {
                  next ??= { ...previous }
                  next[change.id] = { ...cur, measured: { ...change.dimensions } }
                }
              }
            }
            return next ?? previous
          })
        }}
        onNodeClick={(_, node) => onSelect({ kind: 'node', id: Number(node.id) })}
        onEdgeClick={(_, edge) => {
          const claim = graph.edges.find(item => item.claimId === Number(edge.id))
          if (claim) onPickEdge(claim)
        }}
        onPaneClick={() => onSelect(null)}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#d9d9d9" />
        <Panel position="top-left">
          <div className="canvas-controls">
            <button className="btn btn-icon btn-sm" aria-label="放大" onClick={() => zoomIn({ duration: 160 })}><ZoomIn /></button>
            <button className="btn btn-icon btn-sm" aria-label="缩小" onClick={() => zoomOut({ duration: 160 })}><ZoomOut /></button>
            <button className="btn btn-icon btn-sm" aria-label="适应视图" onClick={() => { touched.current = false; fit(220) }}><Scan /></button>
          </div>
        </Panel>
      </ReactFlow>
      {linked < graph.edges.length && (
        <p className="graph-note">有 {graph.edges.length - linked} 条主张尚未关联完整节点，可在「文献与证据库」中查看。</p>
      )}
      {graph.nodes.length === 0 && (
        <div className="graph-empty">
          <h3>暂无变量节点</h3>
          <p>上传 PDF 并运行 AI 解析后，这里会生成自变量与因变量的实证关系图谱。</p>
          <div className="inspector-actions">
            <button className="btn btn-primary" onClick={onUpload}>上传 PDF</button>
            <button className="btn" onClick={onAnalyze}>AI 解析</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function GraphCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  )
}
