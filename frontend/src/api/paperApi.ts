import type { Paper } from '../types/paper'

export async function getPapers(): Promise<Paper[]> {
  const response = await fetch('http://localhost:8080/api/papers')
  if (!response.ok || response.status !== 200) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response.json()
}
