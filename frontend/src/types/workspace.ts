export interface Workspace {
  id: number
  name: string
  description: string | null
  isBuiltin: number
}

export interface EmpiricalClaim {
  id: number
  workspaceId: number
  paperId: number
  metric: string
  effectText: string
  direction: string
  scopeTags: string | null
}
