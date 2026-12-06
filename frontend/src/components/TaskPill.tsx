import { useRef, useState } from 'react'
import { useDismiss } from '../hooks/useDismiss'
import type { useAnalysisTask } from '../hooks/useAnalysisTask'

export const TASK_STEPS = [
  ['EXTRACTING_SPANS', '准备原文段落'],
  ['EXTRACTING_CLAIMS', '抽取实证主张'],
  ['VALIDATING_EVIDENCE', '防幻觉校验'],
  ['DETECTING_TENSIONS', '构建图谱与分歧检测'],
] as const

type Task = ReturnType<typeof useAnalysisTask>

/** 顶栏里的实时进度胶囊：运行时不遮挡主画布，点开可查看阶段与日志。 */
export function TaskPill({ task }: { task?: Task }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  if (!task || (!task.starting && !task.status)) return null
  const { starting, status, events, error, connectionNote, taskId, reconnect, stopTracking, dismiss } = task

  const latest = events.at(-1)
  const reached = TASK_STEPS.reduce((last, [stage], index) => events.some(event => event.stage === stage) ? index : last, -1)
  const running = starting || status === 'RUNNING'
  const label = starting
    ? '正在创建任务…'
    : status === 'COMPLETED' ? '解析完成'
    : status === 'FAILED' ? '解析失败'
    : TASK_STEPS[Math.max(reached, 0)][1]

  return (
    <div className="task-pill" ref={ref}>
      <button className="task-pill-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
        <span className={`task-dot${running ? '' : status === 'FAILED' ? ' is-failed' : ' is-done'}`} />
        <span className="task-stage">{label}</span>
        {latest && <span className="task-counts">{latest.acceptedCount} 通过 · {latest.rejectedCount} 拦截</span>}
      </button>
      {open && (
        <div className="task-pop" role="dialog" aria-label="AI 解析进度">
          <ol className="task-steps">
            {TASK_STEPS.map(([stage, name], index) => (
              <li key={stage} className={`task-step${index <= reached || status === 'COMPLETED' ? ' is-reached' : ''}`}
                aria-current={running && index === reached ? 'step' : undefined}>
                {index + 1}. {name}
              </li>
            ))}
          </ol>
          {latest && (
            <p className="task-counts-row">
              <span>通过 <b>{latest.acceptedCount}</b> 条</span>
              <span>拦截 <b>{latest.rejectedCount}</b> 条</span>
              <span>对账 <b>{latest.tensionCount}</b> 项</span>
            </p>
          )}
          {connectionNote && <p className="hint" role="status">{connectionNote}</p>}
          {error && (
            <div>
              <p className="error-text" role="alert">{error}</p>
              {taskId && (
                <div className="inspector-actions" style={{ marginTop: 8 }}>
                  <button className="btn btn-sm" onClick={reconnect}>重新连接任务</button>
                  <button className="btn btn-sm btn-ghost" onClick={stopTracking}>结束跟踪</button>
                </div>
              )}
            </div>
          )}
          {events.length > 0 && (
            <ol className="task-log" aria-label="阶段日志">
              {events.map((event, index) => <li key={event.id ?? index}>{event.message}</li>)}
            </ol>
          )}
          {!running && (
            <div className="inspector-actions">
              <button className="btn btn-sm btn-ghost" onClick={() => { setOpen(false); dismiss() }}>收起</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
