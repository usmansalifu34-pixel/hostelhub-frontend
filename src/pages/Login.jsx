import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import Field from '../components/Field.jsx'
import { ErrorMessage } from '../components/Status.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const { email, password } = Object.fromEntries(new FormData(event.target))
    setError('')
    setSaving(true)
    try {
      const user = await login(email, password)
      const home = user.role === 'vendor' ? '/dashboard' : '/'
      if (user.status !== 'verified') navigate('/verify', { replace: true })
      else navigate(location.state?.from || home, { replace: true })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="narrow">
      <h1>Log in</h1>
      {params.get('expired') && !error && <p className="message">Please log in again to continue.</p>}
      {location.state?.notice && <p className="message">{location.state.notice}</p>}
      <form onSubmit={handleSubmit}>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <ErrorMessage message={error} />
        <button className="button" disabled={saving}>{saving ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p><Link to="/forgot-password">Forgot your password?</Link></p>
      <p>New here? <Link to="/register">Create an account</Link></p>
    </div>
  )
}
