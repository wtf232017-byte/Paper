import type { GraphState } from '../types/graph'
import { request } from './request'

export async function getGraph(workspaceId: number): Promise<GraphState> {
  return (await request(`/workspaces/${workspaceId}/graph`)).json()
}

async function revise(path: string, method: 'POST' | 'PATCH', body?: object): Promise<GraphState> {
  const response = await request(path, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return response.json()
}

export function splitNode(workspaceId: number, input: {
  nodeId: number; newNodeName: string; moveClaimIds: number[]; renameOriginalNode?: string
}) {
  return revise(`/workspaces/${workspaceId}/curation/split`, 'POST', input)
}

export function mergeNodes(workspaceId: number, input: {
  sourceNodeId: number; targetNodeId: number; mergedName?: string
}) {
  return revise(`/workspaces/${workspaceId}/curation/merge`, 'POST', input)
}

export function updateClaimScope(claimId: number, scopeTags: string) {
  return revise(`/claims/${claimId}/scope`, 'PATCH', { scopeTags })
}

export function undo(workspaceId: number) {
  return revise(`/workspaces/${workspaceId}/curation/undo`, 'POST')
}
