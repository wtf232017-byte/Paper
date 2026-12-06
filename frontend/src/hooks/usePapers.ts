import { useCallback, useEffect, useRef, useState } from 'react'
import { getPapers } from '../api/paperApi'
import { errorMessage } from '../api/request'
import type { Paper } from '../types/paper'

export function usePapers(workspaceId: number) {
  const [papers, setPapers] = useState<Paper[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const request = useRef(0)

  const reload = useCallback(async () => {
    const id = ++request.current
    setLoading(true)
    setError('')
    try {
      const list = await getPapers(workspaceId)
      if (id === request.current) setPapers(list)
    } catch (cause) {
      if (id === request.current) setError(errorMessage(cause))
    } finally {
      if (id === request.current) setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    void reload()
    return () => {
      request.current++
    }
  }, [reload])

  return { papers, loading, error, reload }
}
