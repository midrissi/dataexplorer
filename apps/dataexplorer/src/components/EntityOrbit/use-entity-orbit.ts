import type { OrbitModel } from '@4d/entity-orbit'
import { useEffect, useState } from 'react'
import { loadEntityOrbit } from '~/lib/entity-orbit/load-orbit'

export function useEntityOrbit(dataclassName: string | null, entityKey: string | null) {
  const [model, setModel] = useState<OrbitModel | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    void reloadToken
    if (!dataclassName || !entityKey) {
      setModel(null)
      setLoading(false)
      setError(null)
      return
    }

    const controller = new AbortController()
    setLoading(true)
    setError(null)

    void loadEntityOrbit(dataclassName, entityKey, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) {
          setModel(next)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setModel(null)
        setLoading(false)
        setError(err instanceof Error ? err.message : String(err))
      })

    return () => controller.abort()
  }, [dataclassName, entityKey, reloadToken])

  return {
    model,
    loading,
    error,
    reload: () => setReloadToken((token) => token + 1),
  }
}
