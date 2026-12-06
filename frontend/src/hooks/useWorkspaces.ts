import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../api/request'
import { createWorkspace, getWorkspaces, resetWorkspace } from '../api/workspaceApi'
import type { Workspace } from '../types/workspace'

export function useWorkspaces() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await getWorkspaces()
      setWorkspaces(list)
      return list
    } catch (cause) {
      setError(errorMessage(cause))
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const create = useCallback(async (name: string, description: string) => {
    const created = await createWorkspace(name, description)
    setWorkspaces(list => [...list, created])
    return created
  }, [])

  const reset = useCallback(async (id: number) => {
    await resetWorkspace(id)
  }, [])

  return { workspaces, loading, error, reload, create, reset }
}
