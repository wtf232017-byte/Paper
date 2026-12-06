import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getGraph } from '../api/graphApi'
import { errorMessage } from '../api/request'
import type { GraphSelection, GraphState } from '../types/graph'

/**
 * 图谱状态：服务端返回的 GraphState 是唯一事实来源。
 * 条件透镜的命中集合始终由 graph + selectedScopes 派生，不单独存储。
 */
export function useGraph(workspaceId: number) {
  const [graph, setGraph] = useState<GraphState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedScopes, setSelectedScopes] = useState<string[]>([])
  const [selection, setSelection] = useState<GraphSelection>(null)
  const request = useRef(0)

  /** 接受服务端返回的最新图谱；过期的请求结果会被序号拦截。 */
  const accept = useCallback((next: GraphState) => {
    request.current++
    setError('')
    setLoading(false)
    setGraph(next)
    setSelectedScopes(tags => tags.filter(tag => next.availableScopeTags.includes(tag)))
    setSelection(picked => {
      if (picked?.kind === 'node' && !next.nodes.some(node => node.id === picked.id)) return null
      if (picked?.kind === 'edge' && !next.edges.some(edge => edge.claimId === picked.id)) return null
      return picked
    })
  }, [])

  const reload = useCallback(async () => {
    const id = ++request.current
    setError('')
    try {
      const next = await getGraph(workspaceId)
      if (id === request.current) accept(next)
    } catch (cause) {
      if (id === request.current) {
        setError(errorMessage(cause))
        setLoading(false)
      }
    }
  }, [workspaceId, accept])

  useEffect(() => {
    void reload()
    return () => {
      request.current++
    }
  }, [reload])

  const filtering = selectedScopes.length > 0
  const matchingIds = useMemo(
    () => new Set((graph?.edges ?? [])
      .filter(edge => selectedScopes.every(tag => edge.scopeList.includes(tag)))
      .map(edge => edge.claimId)),
    [graph, selectedScopes],
  )
  const hitPaperCount = useMemo(
    () => new Set((graph?.edges ?? []).filter(edge => matchingIds.has(edge.claimId)).map(edge => edge.paperId)).size,
    [graph, matchingIds],
  )

  return {
    graph, loading, error, reload, accept,
    selectedScopes, setSelectedScopes, filtering, matchingIds, hitPaperCount,
    selection, setSelection,
  }
}
