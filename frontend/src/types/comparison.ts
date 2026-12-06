import type { EmpiricalClaim } from './workspace'

export interface ComparisonClaim extends EmpiricalClaim {
  paperTitle: string
  paperAuthors: string
  paperYear: number
  scopeList: string[]
  evidenceSpanId: number | null
  evidencePageNumber: number | null
  evidenceBboxes: number[][] | null
  paperHasPdf: boolean
}

export type TensionType = 'APPARENT_CONTRADICTION' | 'METRIC_MISMATCH' | 'UNCERTAIN' | 'SAME_DIRECTION'

export interface Tension {
  claimA: ComparisonClaim
  claimB: ComparisonClaim
  type: TensionType
  reason: string
  scopeDiffers: boolean
}

export interface Analysis {
  workspaceId: number
  claims: ComparisonClaim[]
  availableScopeTags: string[]
  tensions: Tension[]
}
