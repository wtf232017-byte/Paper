import { request } from './request'
import type { GapCard, GapDraft } from '../types/ai'

function jsonBody(method: string, body: object): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export async function listCards(workspaceId: number): Promise<GapCard[]> {
  return (await request(`/workspaces/${workspaceId}/gap-cards`)).json()
}

export async function generateDraft(workspaceId: number, selectedScopes: string[]): Promise<GapDraft> {
  return (await request(`/workspaces/${workspaceId}/gap-cards/draft`, jsonBody('POST', { selectedScopes }))).json()
}

export async function saveCard(workspaceId: number, id: number | null, draft: GapDraft): Promise<GapCard> {
  const response = id === null
    ? await request(`/workspaces/${workspaceId}/gap-cards`, jsonBody('POST', draft))
    : await request(`/gap-cards/${id}`, jsonBody('PUT', draft))
  return response.json()
}

export async function deleteCard(id: number) {
  await request(`/gap-cards/${id}`, { method: 'DELETE' })
}

export async function downloadCard(id: number) {
  const response = await request(`/gap-cards/${id}/export`)
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = `gap-card-${id}.md`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
