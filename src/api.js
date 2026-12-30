import { getSaved, removeSaved } from './storage.js'

export const API_URL = import.meta.env.VITE_API_URL

// Defaults for the names are in vite.config.js
export const APP_NAME = import.meta.env.VITE_APP_NAME
export const HOSTEL_NAME = import.meta.env.VITE_HOSTEL_NAME
export const SLOGAN = import.meta.env.VITE_SLOGAN // optional

export const PAGE_SIZE = 12
export const MIN_PASSWORD = 8

// Every request goes through here.
// Returns the JSON body, or throws an Error whose message can be shown to the user.
export async function api(path, { method = 'GET', body } = {}) {
  const token = getSaved('token')
  const isForm = body instanceof FormData

  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  // For FormData the browser sets the Content-Type itself (it includes the boundary).
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  // Don't leave people on "Loading…" forever. Photo uploads get longer.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), isForm ? 90000 : 20000)

  let res, text
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body && !isForm ? JSON.stringify(body) : body,
      signal: controller.signal,
    })
    text = await res.text()
  } catch {
    throw new Error(`Can't reach ${APP_NAME}. Check your connection and try again.`)
  } finally {
    clearTimeout(timer)
  }

  // Token is missing, wrong or expired: log out. The full page load also resets React state.
  if (res.status === 401) {
    removeSaved('token')
    window.location.assign('/login?expired=1')
    throw new Error('Please log in again.')
  }

  if (res.status === 413) throw new Error('That photo is too big. Choose a smaller one.')

  const data = parseJson(text)
  if (!res.ok || !data?.success) {
    throw new Error(readableMessage(data?.msg))
  }
  return data
}

// Error pages from the server itself (not the API) aren't JSON.
function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function readableMessage(msg) {
  if (!msg) return 'Something went wrong. Please try again.'
  // Subscriptions are never mentioned on the site.
  if (/subscri/i.test(msg)) return "You can't manage products right now."
  return msg
}

// Builds the URL for a page of products, newest first unless sort says otherwise.
export function productsPath({ name = '', page = 1, vendorId = '', sort = '-_id' }) {
  const params = new URLSearchParams({ page, amount: PAGE_SIZE, sort })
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
