import type { Workspace } from '../types/workspace'
import { request } from './request'

export async function getWorkspaces(): Promise<Workspace[]> {
  const response = await request('/workspaces')
  return response.json()
}

export async function createWorkspace(name: string, description: string): Promise<Workspace> {
  const response = await request('/workspaces', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  })
  return response.json()
}

export async function resetWorkspace(id: number): Promise<void> {
  await request(`/workspaces/${id}/reset`, { method: 'POST' })
}
