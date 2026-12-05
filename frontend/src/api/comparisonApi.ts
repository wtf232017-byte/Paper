import type { Analysis } from '../types/comparison'
import { request } from './request'

export async function getAnalysis(workspaceId: number): Promise<Analysis> {
  const response = await request(`/workspaces/${workspaceId}/tensions`)
  return response.json()
}
