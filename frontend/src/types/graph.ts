import type { ComparisonClaim, Tension, TensionType } from './comparison'

export interface VariableNode {
  id: number
  name: string
  role: 'INDEPENDENT' | 'DEPENDENT'
  posX: number | null
  posY: number | null
  claimCount: number
  tensionTypes: TensionType[]
}

export interface GraphEdge extends ComparisonClaim {
  claimId: number
  sourceNodeId: number | null
  targetNodeId: number | null
}

export interface GraphState {
  workspaceId: number
  nodes: VariableNode[]
  edges: GraphEdge[]
  tensions: Tension[]
  availableScopeTags: string[]
  undoCount: number
  recentLogs: { id: number; actionType: string; summary: string; createdAt: string }[]
}

export type GraphSelection = { kind: 'node' | 'edge'; id: number } | null
