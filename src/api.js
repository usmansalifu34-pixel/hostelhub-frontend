const API_URL = import.meta.env.VITE_API_URL

export const PAGE_SIZE = 12

// Every request goes through here.
// Returns the JSON body, or throws an Error whose message can be shown to the user.
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token')
  const isForm = body instanceof FormData

  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  // For FormData the browser sets the Content-Type itself (it includes the boundary).
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body && !isForm ? JSON.stringify(body) : body,
      // Don't leave people on "Loading…" forever. Photo uploads get longer.
      signal: AbortSignal.timeout(isForm ? 90000 : 20000),
    })
  } catch {
    throw new Error("Can't reach Elkahub. Check your connection and try again.")
  }

  // Token is missing, wrong or expired: log out. The full page load also resets React state.
  if (res.status === 401) {
    localStorage.removeItem('token')
    window.location.assign('/login?expired=1')
    throw new Error('Please log in again.')
  }

  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.success) {
    throw new Error(readableMessage(data?.msg))
  }
  return data
}

function readableMessage(msg) {
  if (!msg) return 'Something went wrong. Please try again.'
  // Subscriptions are never mentioned on the site.
  if (/subscri/i.test(msg)) return "You can't manage products right now."
  return msg
}

// Builds the URL for a page of products, newest first.
export function productsPath({ name = '', page = 1, vendorId = '' }) {
  const params = new URLSearchParams({ page, amount: PAGE_SIZE, sort: '-_id' })
  // The API treats name as a regex, so escape characters like ( and +
  if (name) params.set('name', name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (vendorId) params.set('vendorId', vendorId)
  return `/products?${params}`
}

export function formatPrice(price) {
  return `₦${Number(price).toLocaleString('en-NG')}`
}

// Some older vendors signed up without a business name.
export function vendorName(vendor) {
  return vendor?.businessName || vendor?.name || 'Hostel vendor'
}
