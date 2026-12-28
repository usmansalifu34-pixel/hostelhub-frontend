import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map() // history entry -> how far down the page it was

// New pages start at the top. Going back returns to where the user was.
export function useScrollPosition() {
  const { key } = useLocation()
  const type = useNavigationType()

  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual' // the browser would do it before the page is ready
    window.scrollTo(0, type === 'POP' ? positions.get(key) || 0 : 0)

    const save = () => positions.set(key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [key, type])
}
