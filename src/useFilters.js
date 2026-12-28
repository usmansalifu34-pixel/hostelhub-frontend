import { useSearchParams } from 'react-router-dom'

// Search, sort and filter choices live in the URL, so the back button and shared links work.
export function useFilters() {
  const [params, setParams] = useSearchParams()

  function setFilter(key, value) {
    // Read the URL itself: params can be a moment behind it on a slow phone
    const next = new URLSearchParams(window.location.search)
    next.delete('page') // from older links
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return [params, setFilter]
}
