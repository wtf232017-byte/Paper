import type { EvidenceSpan, Paper } from '../types/paper'
import type { EmpiricalClaim } from '../types/workspace'
import { request } from './request'

export async function getPapers(workspaceId?: number): Promise<Paper[]> {
  const query = workspaceId === undefined ? '' : `?workspaceId=${workspaceId}`
  const response = await request('/papers' + query)
  return response.json()
}

export async function createPaper(paper: Omit<Paper, 'id' | 'fileName' | 'hasPdf'>): Promise<Paper> {
  const response = await request('/papers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(paper),
  })
  return response.json()
}

export async function uploadPdf(workspaceId: number, form: FormData): Promise<{ paper: Paper; spanCount: number }> {
  const response = await request(`/workspaces/${workspaceId}/papers/upload`, { method: 'POST', body: form })
  return response.json()
}

export async function getSpans(paperId: number): Promise<EvidenceSpan[]> {
  const response = await request(`/papers/${paperId}/spans`)
  return response.json()
}

export async function deletePaper(id: number): Promise<void> {
  await request(`/papers/${id}`, { method: 'DELETE' })
}

export async function getClaims(id: number): Promise<EmpiricalClaim[]> {
  const response = await request(`/papers/${id}/claims`)
  return response.json()
}

export async function addClaim(id: number, claim: Pick<EmpiricalClaim, 'metric' | 'effectText' | 'direction' | 'scopeTags'> & {
  evidenceSpanId?: number
}): Promise<EmpiricalClaim> {
  const response = await request(`/papers/${id}/claims`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(claim),
  })
  return response.json()
}
