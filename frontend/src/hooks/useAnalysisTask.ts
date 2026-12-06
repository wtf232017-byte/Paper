import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../api/request'
import { getModelConfig, getTask, startAnalysis, subscribeToTask } from '../api/taskApi'
import type { AnalysisOptions, ModelConfig, TaskEvent, TaskStatus } from '../types/ai'

export interface StartInput {
  mock: boolean
  paperIds?: number[]
  baseUrl?: string
  model?: string
  apiKey?: string
}

/**
 * AI 解析任务：SSE 实时进度为主，GET /tasks/{id} 轮询兜底。
 * API Key 只在发起请求时作为参数传入，不在这里保存。
 */
export function useAnalysisTask(workspaceId: number, onCompleted: () => void) {
  const [config, setConfig] = useState<ModelConfig | null>(null)
  const [configError, setConfigError] = useState('')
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

  const start = useCallback(async (input: StartInput) => {
    setStarting(true)
    setError('')
    setConnectionNote('')
    setStatus(null)
    setEvents([])
    try {
      const options: AnalysisOptions = input.mock
        ? { mock: true, paperIds: input.paperIds }
        : {
            paperIds: input.paperIds,
            baseUrl: input.baseUrl?.trim() || undefined,
            model: input.model?.trim() || undefined,
            apiKey: input.apiKey?.trim() || undefined,
          }
      const task = await startAnalysis(workspaceId, options)
      setStatus(task.status)
      setTaskId(task.taskId)
      return true
    } catch (cause) {
      setError(errorMessage(cause))
      return false
    } finally {
      setStarting(false)
    }
  }, [workspaceId])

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

  const reconnect = useCallback(() => {
    setError('')
    setRetry(n => n + 1)
  }, [])

  const stopTracking = useCallback(() => {
    setTaskId(null)
    setStatus(null)
    setError('')
  }, [])

  const dismiss = useCallback(() => {
    setStatus(null)
    setEvents([])
    setError('')
  }, [])

  return {
    config, configError, starting, taskId, status, events, error, connectionNote, busy,
    start, reconnect, stopTracking, dismiss,
  }
}
