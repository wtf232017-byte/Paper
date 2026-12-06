import { apiRoot, request } from './request'
import type { AnalysisOptions, ModelConfig, TaskState } from '../types/ai'

export async function getModelConfig(): Promise<ModelConfig> {
  return (await request('/llm/config')).json()
}

export async function startAnalysis(workspaceId: number, options: AnalysisOptions): Promise<{ taskId: string; status: 'RUNNING' }> {
  const response = await request(`/workspaces/${workspaceId}/analyze`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options),
  })
  return response.json()
}

export function subscribeToTask(id: string) {
  return new EventSource(`${apiRoot}/tasks/${encodeURIComponent(id)}/events`)
}

export async function getTask(id: string): Promise<TaskState> {
  return (await request(`/tasks/${encodeURIComponent(id)}`)).json()
}
