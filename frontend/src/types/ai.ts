export interface ModelConfig {
  baseUrl: string
  model: string
  hasServerApiKey: boolean
}

export interface AnalysisOptions {
  baseUrl?: string
  model?: string
  apiKey?: string
  mock?: boolean
}

export type TaskStatus = 'RUNNING' | 'COMPLETED' | 'FAILED'
export type TaskStage = 'EXTRACTING_SPANS' | 'EXTRACTING_CLAIMS' | 'VALIDATING_EVIDENCE' | 'DETECTING_TENSIONS' | 'COMPLETED' | 'FAILED'

export interface TaskEvent {
  id?: number
  stage: TaskStage
  status?: TaskStatus
  message: string
  acceptedCount: number
  rejectedCount: number
  tensionCount: number
  error?: string | null
}

export interface TaskState {
  taskId: string
  workspaceId: number
  status: TaskStatus
  stage: TaskStage
  events: TaskEvent[]
  acceptedCount: number
  rejectedCount: number
  tensionCount: number
  error: string | null
}

export interface GapDraft {
  title: string
  researchQuestion: string
  scopeCondition: string | null
  relatedCitations: string | null
  suggestedDesign: string | null
}

export interface GapCard extends GapDraft {
  id: number
  workspaceId: number
  createdAt: string
  updatedAt: string
}
