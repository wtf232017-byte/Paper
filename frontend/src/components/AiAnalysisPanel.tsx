import { useEffect, useState } from 'react'
import { getModelConfig, getTask, startAnalysis, subscribeToTask } from '../api/taskApi'
import { errorMessage } from '../api/request'
import type { ModelConfig, TaskEvent, TaskStatus } from '../types/ai'

const steps = [
  ['EXTRACTING_SPANS', '准备原文段落'], ['EXTRACTING_CLAIMS', '抽取实证主张'],
  ['VALIDATING_EVIDENCE', '防幻觉校验'], ['DETECTING_TENSIONS', '构建图谱与分歧检测'],
] as const

export default function AiAnalysisPanel({ workspaceId, onCompleted }: { workspaceId: number; onCompleted: () => void }) {
  const [config, setConfig] = useState<ModelConfig | null>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [configError, setConfigError] = useState('')
  const [baseUrl, setBaseUrl] = useState<string | null>(null)
  const [model, setModel] = useState<string | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [starting, setStarting] = useState(false)
  const [taskId, setTaskId] = useState<string | null>(null)
  const [status, setStatus] = useState<TaskStatus | null>(null)
  const [events, setEvents] = useState<TaskEvent[]>([])
  const [error, setError] = useState('')
  const [connectionNote, setConnectionNote] = useState('')
  const [retry, setRetry] = useState(0)
  const busy = starting || taskId !== null

  useEffect(() => {
    let active = true
    getModelConfig().then(value => { if (active) setConfig(value) })
      .catch(cause => { if (active) setConfigError(errorMessage(cause)) })
    return () => { active = false }
  }, [])

  async function start(mock: boolean) {
    setStarting(true)
    setError('')
    setConnectionNote('')
    setStatus(null)
    setEvents([])
    try {
      const task = await startAnalysis(workspaceId, mock ? { mock: true } : {
        baseUrl: baseUrl?.trim() || undefined, model: model?.trim() || undefined, apiKey: apiKey.trim() || undefined,
      })
      if (!mock) setApiKey('')
      setStatus(task.status)
      setTaskId(task.taskId)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setStarting(false)
    }
  }

  useEffect(() => {
    if (taskId === null) return
    const id = taskId
    const source = subscribeToTask(id)
    let active = true
    let recovering = false
    let timer: number | undefined

    function finish(result: TaskStatus, reason?: string | null) {
      source.close()
      setStatus(result)
      setTaskId(null)
      setConnectionNote('')
      if (result === 'COMPLETED') onCompleted()
      else setError(reason || '解析任务失败')
    }

    async function recover(failure?: string) {
      if (recovering) return
      recovering = true
      source.close()
      setConnectionNote(failure ? '正在核对失败原因…' : '实时连接中断，正在查询任务状态…')
      async function query() {
        try {
          const task = await getTask(id)
          if (!active) return
          setEvents(task.events)
          if (task.status === 'RUNNING') {
            timer = window.setTimeout(query, 1500)
          } else {
            finish(task.status, task.error || failure)
          }
        } catch (cause) {
          if (!active) return
          if (failure) finish('FAILED', failure)
          else {
            setConnectionNote('')
            setError('无法查询任务状态：' + errorMessage(cause))
          }
        }
      }
      await query()
    }

    source.onmessage = message => {
      if (!active || recovering) return
      let event: TaskEvent
      try { event = JSON.parse(message.data) }
      catch { void recover(); return }
      setEvents(history => event.id != null && history.some(item => item.id === event.id) ? history : [...history, event])
      if (event.stage === 'FAILED' || event.status === 'FAILED') void recover(event.error || event.message || '解析失败')
      else if (event.stage === 'COMPLETED' || event.status === 'COMPLETED') finish('COMPLETED')
    }
    source.onerror = () => { if (active) void recover() }
    return () => { active = false; source.close(); window.clearTimeout(timer) }
  }, [taskId, retry, onCompleted])

  const latest = events.at(-1)
  const reached = steps.reduce((last, [stage], i) => events.some(event => event.stage === stage) ? i : last, -1)
  return <section className="analysis-panel panel" aria-labelledby="analysis-heading">
    <div className="section-heading"><h2 id="analysis-heading">AI 解析</h2>
      <button className="secondary" aria-expanded={configOpen} onClick={() => setConfigOpen(!configOpen)}>模型配置</button>
    </div>
    {configOpen && <div className="model-fields">
      <label>Base URL<input type="url" value={baseUrl ?? config?.baseUrl ?? ''} onChange={e => setBaseUrl(e.target.value)} /></label>
      <label>Model<input value={model ?? config?.model ?? ''} onChange={e => setModel(e.target.value)} /></label>
      <label>API Key<input type="password" autoComplete="off" value={apiKey} onChange={e => setApiKey(e.target.value)} /></label>
      <p className="hint">{config?.hasServerApiKey && '后端已配置默认密钥。'}密钥仅用于本次后端请求，不写入数据库或本地存储。</p>
      {configError && <p className="error" role="alert">默认配置加载失败：{configError}</p>}
    </div>}
    <div className="actions">
      <button disabled={busy} onClick={() => start(false)}>AI 自动抽取与对撞</button>
      <button className="secondary" disabled={busy} onClick={() => start(true)}>离线模拟演练（Mock）</button>
    </div>
    {(starting || status) && <div className="task-progress">
      <ol className="task-steps">{steps.map(([stage, label], index) => <li key={stage}
        aria-current={status === 'RUNNING' && index === reached ? 'step' : undefined}
        className={index <= reached || status === 'COMPLETED' ? 'reached' : ''}>{index + 1}. {label}</li>)}</ol>
      <p role="status">{starting ? '正在创建任务…' : status === 'COMPLETED' ? '解析完成' : status === 'FAILED' ? '解析失败' : '正在解析'}
        {latest && ` · 通过 ${latest.acceptedCount} 条 · 拦截 ${latest.rejectedCount} 条 · 对账 ${latest.tensionCount} 项`}</p>
      {events.length > 0 && <ol className="task-log" aria-label="阶段日志">{events.map((event, i) =>
        <li key={event.id ?? i}>{event.message}</li>)}</ol>}
    </div>}
    {connectionNote && <p className="hint" role="status">{connectionNote}</p>}
    {error && <div className="error" role="alert">{error}
      {taskId && <button className="secondary" onClick={() => { setError(''); setRetry(n => n + 1) }}>重新连接任务</button>}
      {taskId && <button className="secondary" onClick={() => { setTaskId(null); setStatus(null); setError('') }}>结束跟踪</button>}
    </div>}
  </section>
}
