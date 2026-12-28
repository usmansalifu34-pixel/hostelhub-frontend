import { useAuth } from './AuthContext.jsx'
import { useFetch } from './useFetch.js'

// The vendor list. Logged-in users get the version that includes roomNum and whatsapp.
// Kept in memory so going back doesn't make the page jump while it loads.
export function useVendors() {
  const { user, loading: authLoading } = useAuth()
  let path = user ? '/vendor/vendors/rooms' : '/vendor/vendors'
  if (authLoading) path = null

  const { data, error, loading, reload } = useFetch(path, { keep: true })
  return { vendors: data?.vendors, error, loading, reload }
}
