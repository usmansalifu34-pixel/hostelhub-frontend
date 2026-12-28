import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, MIN_PASSWORD } from '../api.js'
import Field from '../components/Field.jsx'
import { ErrorMessage } from '../components/Status.jsx'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function sendCode(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api('/auth/password/reset', { method: 'POST', body: { email } })
      setCodeSent(true)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  async function changePassword(event) {
    event.preventDefault()
    const { code, UserPassword } = Object.fromEntries(new FormData(event.target))
    if (UserPassword.length < MIN_PASSWORD) {
      return setError(`Your password must be at least ${MIN_PASSWORD} characters.`)
    }
    setError('')
    setBusy(true)
    try {
      await api('/auth/password/change', { method: 'POST', body: { email, code: code.trim(), UserPassword } })
      navigate('/login', { replace: true, state: { notice: 'Password changed. Log in with your new password.' } })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (!codeSent) {
    return (
      <div className="narrow">
        <h1>Reset your password</h1>
        <form onSubmit={sendCode}>
          <Field label="Email" name="email" type="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} required />
          <ErrorMessage message={error} />
          <button className="button" disabled={busy}>{busy ? 'Sending…' : 'Send me a code'}</button>
        </form>
      </div>
    )
  }

  return (
    <div className="narrow">
      <h1>Choose a new password</h1>
      <p className="message">
        If {email} has an account, we sent it a 6-digit code. <strong>Check your spam folder</strong> if you don't see it. It expires in 15 minutes.
      </p>
      <form onSubmit={changePassword}>
        <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code"
          pattern="\s*[0-9]{6}\s*" title="Enter the 6 digits from the email" required />
        <Field label="New password" name="UserPassword" type="password" autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters`} required />
        <ErrorMessage message={error} />
        <button className="button" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
      <button type="button" className="button secondary" onClick={() => { setCodeSent(false); setError('') }}>
        Send another code
      </button>
    </div>
  )
}
