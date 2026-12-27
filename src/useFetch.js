import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

// Loads a path when the component mounts and again whenever the path changes.
// Pass null to skip the request.
export function useFetch(path) {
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
      .then((result) => !ignore && setData(result))
      .catch((err) => {
        if (ignore) return
        setData(null)
        setError(err.message)
      })
      .finally(() => !ignore && setLoading(false))

    return () => {
      ignore = true
    }
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data, error, loading, reload }
}
