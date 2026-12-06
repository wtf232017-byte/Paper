export interface ModelConfig {
  baseUrl: string
  model: string
  hasServerApiKey: boolean
}

export interface AnalysisOptions {
  /** 仅解析指定论文；缺省表示解析当前课题全部论文。 */
  paperIds?: number[]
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
