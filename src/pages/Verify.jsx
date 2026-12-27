import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import Field from '../components/Field.jsx'
import { ErrorMessage, Loading } from '../components/Status.jsx'

export default function Verify() {
  const { user, loading, verifyEmail } = useAuth()
  const { state } = useLocation()
  const [codeSent, setCodeSent] = useState(Boolean(state?.codeSent))
  const [error, setError] = useState(state?.emailFailed ? "We couldn't send your code. Tap \"Send a new code\" to try again." : '')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const { email, code } = Object.fromEntries(new FormData(event.target))
    setError('')
    setBusy(true)
    try {
      await verifyEmail(email, code.trim())
      // Once the user is verified, the redirect below takes over.
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  async function resend() {
    setError('')
    setCodeSent(false)
    setBusy(true)
    try {
      await api('/auth/email/code')
      setCodeSent(true)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  if (loading) return <Loading />
  if (user?.status === 'verified') {
    return <Navigate to={user.role === 'vendor' ? '/dashboard' : '/'} replace />
  }

  return (
    <div className="narrow">
      <h1>Verify your email</h1>
      {codeSent ? (
        <p className="message" role="status">
          We emailed you a 6-digit code. <strong>Check your spam folder</strong> if you don't see it. It expires in 10 minutes.
        </p>
      ) : (
        <p>Enter the 6-digit code from your email. Check your spam folder if you don't see it.</p>
      )}
      <form onSubmit={handleSubmit}>
        <Field label="Email" name="email" type="email" defaultValue={user?.email || state?.email}
          readOnly={Boolean(user)} required />
        <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code"
          pattern="\s*[0-9]{6}\s*" title="Enter the 6 digits from the email" required />
        <ErrorMessage message={error} />
        <button className="button" disabled={busy}>Verify</button>
      </form>
      {user ? (
        <button type="button" className="button secondary" disabled={busy} onClick={resend}>Send a new code</button>
      ) : (
        <p>Need a new code? <Link to="/login">Log in first</Link>, then ask for one.</p>
      )}
    </div>
  )
}
