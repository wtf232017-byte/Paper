import { useRef, useState } from 'react'
import { Check, ChevronDown, FileText, Plus, RotateCcw, Sparkles, Undo2, Upload } from 'lucide-react'
import { useDismiss } from '../hooks/useDismiss'
import type { useAnalysisTask } from '../hooks/useAnalysisTask'
import type { GraphState } from '../types/graph'
import type { Workspace } from '../types/workspace'
import { TaskPill } from './TaskPill'

interface Props {
  workspace: Workspace | null
  workspaces: Workspace[]
  onSelect: (workspace: Workspace) => void
  onNewWorkspace: () => void
  onResetWorkspace: () => void
  onUpload: () => void
  onAnalyze: () => void
  onGapCards: () => void
  cardCount: number | null
  undoCount: number
  undoBusy: boolean
  onUndo: () => void
  logs: GraphState['recentLogs']
  task?: ReturnType<typeof useAnalysisTask>
}

/** 课题切换器：下拉切换、新建课题、内置课题一键重置。 */
function WorkspaceSwitcher({ workspace, workspaces, onSelect, onNewWorkspace, onResetWorkspace }: Pick<
  Props, 'workspace' | 'workspaces' | 'onSelect' | 'onNewWorkspace' | 'onResetWorkspace'>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  return (
    <div className="ws" ref={ref}>
      <button className="btn btn-ghost ws-trigger" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ws-name">{workspace?.name ?? '选择课题'}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="menu ws-menu" role="menu" aria-label="课题">
          <p className="menu-label">课题 · {workspaces.length}</p>
          {workspaces.map(item => (
            <button key={item.id} className="menu-item" role="menuitem" aria-current={item.id === workspace?.id}
              onClick={() => { setOpen(false); if (item.id !== workspace?.id) onSelect(item) }}>
              <span className="menu-text">{item.name}</span>
              {item.isBuiltin === 1 && <span className="tag tag-soft menu-flag">内置</span>}
              {item.id === workspace?.id && <Check />}
            </button>
          ))}
          <div className="menu-sep" />
          <button className="menu-item" role="menuitem" onClick={() => { setOpen(false); onNewWorkspace() }}>
            <Plus /><span className="menu-text">新建课题…</span>
          </button>
          {workspace?.isBuiltin === 1 && (
            <button className="menu-item is-danger" role="menuitem" onClick={() => { setOpen(false); onResetWorkspace() }}>
              <RotateCcw /><span className="menu-text">重置内置课题…</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** 撤销：主按钮随处可点，右侧箭头展开修订历史。 */
function UndoMenu({ count, busy, logs, onUndo }: { count: number; busy: boolean; logs: Props['logs']; onUndo: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  return (
    <div className="undo" ref={ref}>
      <button className="btn btn-ghost" disabled={!count || busy} onClick={onUndo} title="撤销上一步人工修订">
        <Undo2 /><span className="btn-label">撤销</span><span className="count">{count}</span>
      </button>
      <button className="btn btn-ghost" aria-label="修订历史" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronDown />
      </button>
      {open && (
        <div className="menu undo-menu" role="dialog" aria-label="修订历史">
          <p className="menu-label">最近修订 · 可撤销 {count} 步</p>
          {logs.length === 0
            ? <p className="hint" style={{ padding: '6px 10px 8px' }}>暂无修订记录。拆分、合并或修改实验条件后，可在此回看并逐步撤销。</p>
            : (
              <ul className="log-list">
                {logs.map(log => (
                  <li key={log.id}>
                    <span className="log-summary">{log.summary}</span>
                    <span className="log-meta">{log.actionType} · <time dateTime={log.createdAt}>{log.createdAt}</time></span>
                  </li>
                ))}
              </ul>
            )}
        </div>
      )}
    </div>
  )
}

export function TopBar(props: Props) {
  const { workspace, workspaces, onSelect, onNewWorkspace, onResetWorkspace, onUpload, onAnalyze, onGapCards,
    cardCount, undoCount, undoBusy, onUndo, logs, task } = props
  return (
    <header className="topbar">
      <div className="brand">
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
          <path d="M2 3.5 7.5 9 2 14.5" />
          <path d="M16 3.5 10.5 9l5.5 5.5" />
          <circle cx="9" cy="9" r="1.4" fill="currentColor" stroke="none" />
        </svg>
        <span>PaperCollider</span>
      </div>
      <span className="topbar-sep" aria-hidden="true" />
      <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} onSelect={onSelect}
        onNewWorkspace={onNewWorkspace} onResetWorkspace={onResetWorkspace} />
      <div className="topbar-spacer" />
      <TaskPill task={task} />
      <nav className="topbar-actions" aria-label="全局操作">
        <button className="btn btn-ghost" onClick={onUpload}>
          <Upload /><span className="btn-label">上传 PDF</span>
        </button>
        <button className="btn btn-ghost" onClick={onAnalyze} aria-haspopup="dialog">
          <Sparkles /><span className="btn-label">AI 解析</span>
        </button>
        <button className="btn btn-ghost" onClick={onGapCards} aria-haspopup="dialog">
          <FileText /><span className="btn-label">开题卡</span><span className="count">{cardCount ?? '…'}</span>
        </button>
        <span className="topbar-sep" aria-hidden="true" />
        <UndoMenu count={undoCount} busy={undoBusy} logs={logs} onUndo={onUndo} />
      </nav>
    </header>
  )
}
