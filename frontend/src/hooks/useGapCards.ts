import { useCallback, useEffect, useState } from 'react'
import { listCards } from '../api/gapCardApi'
import { errorMessage } from '../api/request'
import type { GapCard } from '../types/ai'

export function useGapCards(workspaceId: number) {
  const [cards, setCards] = useState<GapCard[] | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setError('')
    try {
      setCards(await listCards(workspaceId))
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }, [workspaceId])

  useEffect(() => {
    void reload()
  }, [reload])

  const upsert = useCallback((saved: GapCard) => {
    setCards(list => [saved, ...(list ?? []).filter(card => card.id !== saved.id)])
  }, [])

  const remove = useCallback((id: number) => {
    setCards(list => list?.filter(card => card.id !== id) ?? null)
  }, [])

  return { cards, error, reload, upsert, remove }
}
