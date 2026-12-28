import { useState } from 'react'
import { APP_NAME, vendorName } from '../api.js'

// Shares a link to a vendor's page, or copies it if the browser can't share.
export default function ShareButton({ vendor, label }) {
  const [message, setMessage] = useState('')
  const url = `${window.location.origin}/vendors/${vendor._id}`

  async function handleClick() {
    setMessage('')
    if (navigator.share) {
      try {
        await navigator.share({ title: `${vendorName(vendor)} on ${APP_NAME}`, url })
        return
      } catch (err) {
        // AbortError: they closed the menu. InvalidStateError: it's already open.
        if (err.name === 'AbortError' || err.name === 'InvalidStateError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Link copied')
    } catch {
      setMessage(`Copy this link: ${url}`)
    }
  }

  return (
    <div className="share">
      <button type="button" className="button secondary" onClick={handleClick}>{label}</button>
      <span role="status">{message}</span>
    </div>
  )
}
