import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ChevronDown, ChevronUp, Library, Maximize2, Minimize2, Network } from 'lucide-react'
import { undo } from './api/graphApi'
import { errorMessage } from './api/request'
import { AnalysisDrawer } from './components/AnalysisDrawer'
import { ConfirmResetDialog, NewWorkspaceDialog, PaperDialog, UploadDialog } from './components/Dialogs'
import { GapCardDrawer } from './components/GapCardDrawer'
import { GraphInspector, type Commit } from './components/GraphInspector'
import { LibraryView } from './components/LibraryView'
import { PdfReader } from './components/PdfReader'
import { ScopeLens } from './components/ScopeLens'
import { TensionLedger } from './components/TensionLedger'
import { TopBar } from './components/TopBar'
import { evidenceTarget } from './components/ui/Marks'
import { ToastProvider, useToast } from './components/ui/Toast'
import { useAnalysisTask } from './hooks/useAnalysisTask'
import { useDrag } from './hooks/useDrag'
import { useGapCards } from './hooks/useGapCards'
import { useGraph } from './hooks/useGraph'
import { usePapers } from './hooks/usePapers'
import { useWorkspaces } from './hooks/useWorkspaces'
import type { GraphEdge } from './types/graph'
import type { ReadingTarget } from './types/paper'
import type { Workspace } from './types/workspace'

const GraphCanvas = lazy(() => import('./components/GraphCanvas'))

type CanvasMode = 'split' | 'max' | 'min'
const READER_MIN = 340

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

interface StudioProps {
  workspace: Workspace
  workspaces: Workspace[]
  onSelect: (workspace: Workspace) => void
  onNewWorkspace: () => void
  onResetWorkspace: () => void
}

/** 单个课题的完整工作台：顶栏、透镜、双栏工作台与各类浮层。 */
function WorkspaceStudio({ workspace, workspaces, onSelect, onNewWorkspace, onResetWorkspace }: StudioProps) {
  const toast = useToast()
  const { graph, error: graphError, reload: reloadGraph, accept, selectedScopes, setSelectedScopes, filtering,
    matchingIds, hitPaperCount, selection, setSelection } = useGraph(workspace.id)
  const { papers, loading: papersLoading, error: papersError, reload: reloadPapers } = usePapers(workspace.id)
  const { cards, error: cardsError, reload: reloadCards, upsert, remove } = useGapCards(workspace.id)

  const [tab, setTab] = useState<'collide' | 'library'>('collide')
  const [target, setTarget] = useState<ReadingTarget | null>(null)
  // 窄屏下阅读器是覆盖抽屉，默认收起，点选证据时才展开。
  const [readerOpen, setReaderOpen] = useState(() => window.matchMedia('(min-width: 901px)').matches)
  const [readerWidth, setReaderWidth] = useState<number | undefined>(undefined)
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('split')
  const [canvasRatio, setCanvasRatio] = useState(62)
  const [inspectorHeight, setInspectorHeight] = useState(0)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [paperOpen, setPaperOpen] = useState(false)
  const [analysisOpen, setAnalysisOpen] = useState(false)
  const [gapRequest, setGapRequest] = useState<{ scopes: string[] | null } | null>(null)
  const [undoBusy, setUndoBusy] = useState(false)
  const collideRef = useRef<HTMLDivElement>(null)
  const inspectorSlot = useRef<HTMLDivElement>(null)

  const reloadAll = useCallback(() => {
    void reloadPapers()
    void reloadGraph()
  }, [reloadPapers, reloadGraph])
  const task = useAnalysisTask(workspace.id, reloadAll)

  /** 人工修订：等待后端返回的最新 GraphState 后再更新界面，不做乐观更新。 */
  const commit = useCallback<Commit>(async (action, success) => {
    try {
      accept(await action())
      toast({ kind: 'success', title: success })
      return true
    } catch (cause) {
      toast({ kind: 'error', title: '修订未生效', detail: errorMessage(cause) })
      return false
    }
  }, [accept, toast])

  const read = useCallback((next: ReadingTarget) => {
    setTarget(next)
    setReaderOpen(true)
  }, [])

  const pickEdge = useCallback((claim: GraphEdge) => {
    setSelection({ kind: 'edge', id: claim.claimId })
    const evidence = evidenceTarget(claim)
    if (evidence) read(evidence)
  }, [setSelection, read])

  async function runUndo() {
    setUndoBusy(true)
    try {
      accept(await undo(workspace.id))
      toast({ kind: 'success', title: '已撤销上一步修订' })
    } catch (cause) {
      toast({ kind: 'error', title: '撤销失败', detail: errorMessage(cause) })
    } finally {
      setUndoBusy(false)
    }
  }

  // 修订栏的高度交给画布：图谱只适配到它上方的可见区域。
  useEffect(() => {
    const element = inspectorSlot.current
    if (!element) return
    const observer = new ResizeObserver(() => setInspectorHeight(element.offsetHeight))
    observer.observe(element)
    return () => observer.disconnect()
  }, [selection])

  const rowDrag = useDrag(useCallback((event: PointerEvent) => {
    const element = collideRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    setCanvasRatio(clamp((event.clientY - rect.top) / rect.height * 100, 24, 82))
  }, []), 'is-resizing-row')

  const colDrag = useDrag(useCallback((event: PointerEvent) => {
    setReaderWidth(clamp(window.innerWidth - event.clientX, READER_MIN, window.innerWidth * 0.68))
  }, []), 'is-resizing-col')

  function onRowKey(event: KeyboardEvent) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    setCanvasRatio(value => clamp(value + (event.key === 'ArrowUp' ? -2 : 2), 24, 82))
  }

  function onColKey(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const current = readerWidth ?? window.innerWidth * 0.42
    setReaderWidth(clamp(current + (event.key === 'ArrowLeft' ? 16 : -16), READER_MIN, window.innerWidth * 0.68))
  }

  const tensions = graph?.tensions ?? []
  const fadedTensions = filtering
    ? tensions.filter(({ claimA, claimB }) => !(matchingIds.has(claimA.id) && matchingIds.has(claimB.id))).length
    : 0

  return (
    <>
      <TopBar workspace={workspace} workspaces={workspaces} onSelect={onSelect} onNewWorkspace={onNewWorkspace}
        onResetWorkspace={onResetWorkspace} onUpload={() => setUploadOpen(true)} onAnalyze={() => setAnalysisOpen(true)}
        onGapCards={() => setGapRequest({ scopes: null })} cardCount={cards?.length ?? null}
        undoCount={graph?.undoCount ?? 0} undoBusy={undoBusy} onUndo={runUndo} logs={graph?.recentLogs ?? []} task={task} />

      {graph
        ? (
          <ScopeLens tags={graph.availableScopeTags} selectedScopes={selectedScopes} onChange={setSelectedScopes}
            hitPaperCount={hitPaperCount} hitClaimCount={matchingIds.size}
            onDraftGap={() => setGapRequest({ scopes: selectedScopes })} />
        )
        : (
          <section className="lens" aria-label="实验条件透镜">
            <div className="lens-row">
              <span className="hint" role="status">{graphError ? '实验条件加载失败' : '正在加载实验条件…'}</span>
            </div>
          </section>
        )}

      <div className="workbench">
        <section className="stage" aria-label="研究工作台">
          <div className="stage-tabs" role="tablist" aria-label="工作台视图">
            <button className="tab" role="tab" id="tab-collide" aria-controls="stage-panel" aria-selected={tab === 'collide'} onClick={() => setTab('collide')}>
              <Network />对撞画布与对账
            </button>
            <button className="tab" role="tab" id="tab-library" aria-controls="stage-panel" aria-selected={tab === 'library'} onClick={() => setTab('library')}>
              <Library />文献与证据库<span className="count">{papers.length}</span>
            </button>
          </div>
          <div className="stage-body" id="stage-panel" role="tabpanel" aria-labelledby={tab === 'collide' ? 'tab-collide' : 'tab-library'}>
            {tab === 'collide'
              ? graphError
                ? (
                  <div className="ledger-empty" role="alert">
                    <strong>关系图谱加载失败</strong>
                    <p>{graphError}</p>
                    <button className="btn btn-sm" onClick={() => void reloadGraph()}>重新加载图谱</button>
                  </div>
                )
                : !graph
                  ? <p className="reader-status" role="status">正在加载关系图谱…</p>
                  : (
                    <div ref={collideRef}
                      className={`collide${canvasMode === 'max' ? ' is-max' : canvasMode === 'min' ? ' is-min' : ''}`}
                      style={{ '--canvas-grow': canvasRatio, '--ledger-grow': 100 - canvasRatio } as CSSProperties}>
                      <div className="canvas-pane">
                        <div className="pane-head">
                          <span className="pane-title">实证关系图谱</span>
                          <span className="pane-meta"><span className="num">{graph.nodes.length}</span> 个节点 · <span className="num">{graph.edges.length}</span> 条连线</span>
                          <span className="pane-hint">点击节点修订 · 点击连线定位原文</span>
                          <div className="pane-tools">
                            <button className="btn btn-ghost btn-icon btn-sm" aria-pressed={canvasMode === 'max'}
                              aria-label={canvasMode === 'max' ? '还原画布' : '最大化画布'} title={canvasMode === 'max' ? '还原画布' : '最大化画布'}
                              onClick={() => setCanvasMode(canvasMode === 'max' ? 'split' : 'max')}>
                              {canvasMode === 'max' ? <Minimize2 /> : <Maximize2 />}
                            </button>
                            <button className="btn btn-ghost btn-icon btn-sm" aria-pressed={canvasMode === 'min'}
                              aria-label={canvasMode === 'min' ? '展开画布' : '折叠画布'} title={canvasMode === 'min' ? '展开画布' : '折叠画布'}
                              onClick={() => setCanvasMode(canvasMode === 'min' ? 'split' : 'min')}>
                              {canvasMode === 'min' ? <ChevronDown /> : <ChevronUp />}
                            </button>
                          </div>
                        </div>
                        <div className="canvas-body">
                          <Suspense fallback={<p className="reader-status" role="status">正在加载关系画布…</p>}>
                            <GraphCanvas graph={graph} matchingIds={matchingIds} filtering={filtering} selection={selection}
                              inspectedHeight={inspectorHeight} onSelect={setSelection} onPickEdge={pickEdge}
                              onUpload={() => setUploadOpen(true)} onAnalyze={() => setAnalysisOpen(true)} />
                          </Suspense>
                          <div className="inspector-slot" ref={inspectorSlot}>
                            <GraphInspector graph={graph} selection={selection} onClose={() => setSelection(null)}
                              onCommit={commit} onRead={read} />
                          </div>
                        </div>
                      </div>
                      <div className={`split-row${rowDrag.dragging ? ' is-dragging' : ''}`} role="separator" tabIndex={0}
                        aria-orientation="horizontal" aria-label="调整画布与对账单的高度" aria-valuenow={Math.round(canvasRatio)}
                        onPointerDown={rowDrag.start} onKeyDown={onRowKey} />
                      <div className="ledger-pane">
                        <div className="pane-head">
                          <span className="pane-title">分歧诊断与对账单</span>
                          <span className="pane-meta">
                            <span className="num">{tensions.length}</span> 组对账
                            {fadedTensions > 0 && <> · <span className="num">{fadedTensions}</span> 组已淡出</>}
                          </span>
                        </div>
                        <div className="ledger-body">
                          <TensionLedger tensions={tensions} matchingIds={matchingIds} filtering={filtering} onRead={read} />
                        </div>
                      </div>
                    </div>
                  )
              : (
                <LibraryView papers={papers} loading={papersLoading} error={papersError} graph={graph} filtering={filtering}
                  matchingIds={matchingIds} onReload={() => void reloadPapers()} onRefreshGraph={() => void reloadGraph()}
                  onRead={read} onUpload={() => setUploadOpen(true)} onNewPaper={() => setPaperOpen(true)}
                  onPaperDeleted={id => { setTarget(current => current?.paperId === id ? null : current); reloadAll() }}
                  onError={(title, detail) => toast({ kind: 'error', title, detail })}
                  onNotice={(title, detail) => toast({ kind: 'success', title, detail })} />
              )}
          </div>
        </section>
        {readerOpen && (
          <div className={`split-col${colDrag.dragging ? ' is-dragging' : ''}`} role="separator" tabIndex={0}
            aria-orientation="vertical" aria-label="调整原文阅读器宽度" aria-valuenow={Math.round(readerWidth ?? window.innerWidth * 0.42)}
            onPointerDown={colDrag.start} onKeyDown={onColKey} />
        )}
        <PdfReader target={target} open={readerOpen} onToggle={() => setReaderOpen(!readerOpen)} width={readerWidth} />
      </div>

      {uploadOpen && <UploadDialog workspaceId={workspace.id} onClose={() => setUploadOpen(false)} onUploaded={reloadAll} />}
      {paperOpen && <PaperDialog workspaceId={workspace.id} onClose={() => setPaperOpen(false)} onCreated={reloadAll} />}
      {analysisOpen && <AnalysisDrawer papers={papers} task={task} onClose={() => setAnalysisOpen(false)} />}
      {gapRequest && (
        <GapCardDrawer workspaceId={workspace.id} cards={cards} listError={cardsError} reload={() => void reloadCards()}
          selectedScopes={selectedScopes} initialScopes={gapRequest.scopes} onSaved={upsert} onDeleted={remove}
          onClose={() => setGapRequest(null)} />
      )}
    </>
  )
}

function Studio() {
  const toast = useToast()
  const { workspaces, loading, error, reload, create, reset } = useWorkspaces()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [resetCount, setResetCount] = useState(0)
  const [newOpen, setNewOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const workspace = workspaces.find(item => item.id === selectedId) ?? workspaces[0] ?? null

  // 课题列表在后台刷新时保持当前选择；列表为空时回落到第一个。
  useEffect(() => {
    if (workspace && workspace.id !== selectedId) setSelectedId(workspace.id)
  }, [workspace, selectedId])

  async function createWorkspace(name: string, description: string) {
    const created = await create(name, description)
    setSelectedId(created.id)
    toast({ kind: 'success', title: `已创建课题「${created.name}」` })
  }

  async function resetWorkspace() {
    if (!workspace) return
    await reset(workspace.id)
    setResetCount(n => n + 1)
    toast({ kind: 'success', title: '内置课题已重置' })
  }

  if (!workspace) {
    return (
      <div className="app is-boot">
        <TopBar workspace={null} workspaces={workspaces} onSelect={item => setSelectedId(item.id)}
          onNewWorkspace={() => setNewOpen(true)} onResetWorkspace={() => setResetOpen(true)}
          onUpload={() => {}} onAnalyze={() => {}} onGapCards={() => {}} cardCount={null}
          undoCount={0} undoBusy={false} onUndo={() => {}} logs={[]} />
        <div className="boot">
          {loading
            ? <p role="status">正在加载课题…</p>
            : error
              ? (
                <>
                  <h1>无法连接后端</h1>
                  <p>{error}</p>
                  <button className="btn btn-primary" onClick={() => void reload()}>重试</button>
                </>
              )
              : (
                <>
                  <h1>还没有课题</h1>
                  <p>新建一个课题，上传 PDF 并运行 AI 解析，即可生成实证关系图谱与分歧对账单。</p>
                  <button className="btn btn-primary" onClick={() => setNewOpen(true)}>新建课题</button>
                </>
              )}
        </div>
        {newOpen && <NewWorkspaceDialog onClose={() => setNewOpen(false)} onCreate={createWorkspace} />}
      </div>
    )
  }

  return (
    <div className="app">
      <WorkspaceStudio key={`${workspace.id}:${resetCount}`} workspace={workspace} workspaces={workspaces}
        onSelect={item => setSelectedId(item.id)} onNewWorkspace={() => setNewOpen(true)}
        onResetWorkspace={() => setResetOpen(true)} />
      {newOpen && <NewWorkspaceDialog onClose={() => setNewOpen(false)} onCreate={createWorkspace} />}
      {resetOpen && (
        <ConfirmResetDialog name={workspace.name} onClose={() => setResetOpen(false)} onConfirm={resetWorkspace} />
      )}
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <Studio />
    </ToastProvider>
  )
}
