import { API_URL } from './api.js'

// Tells the API that someone opened the site: once per visit (browser tab), not once per page.
export function countVisit() {
  // Only the live site counts. It's a real build, on https, at the same address as its API.
  // That leaves out development, tests and previews.
  const { protocol, origin } = window.location
  if (!import.meta.env.PROD || protocol !== 'https:' || !API_URL.startsWith(`${origin}/`)) return

  try {
    if (sessionStorage.getItem('visited')) return
    sessionStorage.setItem('visited', '1')
  } catch {
    // Storage is blocked: count this page load
  }

  // Not sent through api(), which shows errors and can log people out.
  // keepalive lets it finish if the person leaves straight away.
  fetch(`${API_URL}/visits`, { method: 'POST', keepalive: true }).catch(() => {})
}
