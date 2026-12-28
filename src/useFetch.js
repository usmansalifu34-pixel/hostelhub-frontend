import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

// Loads a path when the component mounts and again whenever the path changes.
// Pass null to skip the request. With { keep: true } the last result for a path is
// remembered and shown straight away next time, while a fresh copy loads.
const kept = new Map()

export function useFetch(path, { keep = false } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    let ignore = false // set when a newer request replaces this one
    setLoading(true)
    setError('')

    api(path)
      .then((result) => {
        if (keep) kept.set(path, result)
        if (!ignore) setData(result)
      })
      .catch((err) => {
        if (ignore) return
        setData(null)
        setError(err.message)
      })
      .finally(() => !ignore && setLoading(false))

    return () => {
      ignore = true
    }
  }, [path, version, keep])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  if (keep && kept.has(path)) return { data: kept.get(path), error: '', loading: false, reload }
  return { data, error, loading, reload }
}
