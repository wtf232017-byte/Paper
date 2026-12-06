export interface Paper {
  id: number
  workspaceId: number
  title: string
  authors: string
  year: number
  summary: string | null
  fileName: string | null
  hasPdf: boolean
}

export interface EvidenceSpan {
  id: number
  paperId: number
  pageNumber: number
  paragraphIndex: number
  text: string
  bboxes: number[][]
}

export interface ReadingTarget {
  paperId: number
  title: string
  pageNumber: number
  bboxes: number[][]
}
