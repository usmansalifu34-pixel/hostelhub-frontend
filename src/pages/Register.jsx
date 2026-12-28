import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, MIN_PASSWORD } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { cleanWhatsapp } from '../whatsapp.js'
import Field from '../components/Field.jsx'
import { ErrorMessage } from '../components/Status.jsx'

export default function Register() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState('customer')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    // role comes from the radio buttons; vendor fields are only there for vendors
    const body = Object.fromEntries(new FormData(event.target))
    for (const key in body) if (key !== 'password') body[key] = body[key].trim()
    if (role === 'vendor' && (!body.businessName || !body.roomNum)) {
      return setError('Enter your business name and room number.')
    }
    try {
      body.whatsapp = cleanWhatsapp(body.whatsapp) || undefined // undefined isn't sent
    } catch (err) {
      return setError(err.message)
    }
    if (body.password.length < MIN_PASSWORD) {
      return setError(`Your password must be at least ${MIN_PASSWORD} characters.`)
    }

    setError('')
    setSaving(true)
    let emailFailed = false
    try {
      await api('/auth/register', { method: 'POST', body })
    } catch (err) {
      // The API saves the account before sending the email. If only the email
      // failed, carry on: the user can resend the code from the verify page.
      emailFailed = err.message.startsWith('Could not send email')
      if (!emailFailed) {
        setError(err.message)
        setSaving(false)
        return
      }
    }

    // Log in straight away so "resend code" works. If this fails, the verify
    // page still works and shows a login link instead.
    await login(body.email, body.password).catch(() => {})
    navigate('/verify', { replace: true, state: { email: body.email, codeSent: !emailFailed, emailFailed } })
  }

  return (
    <div className="narrow">
      <h1>Create an account</h1>
      <form onSubmit={handleSubmit}>
        <fieldset className="choices">
          <legend>I want to</legend>
          {[['customer', 'Buy things'], ['vendor', 'Sell things']].map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
              {label}
            </label>
          ))}
        </fieldset>
        <Field label="Your name" name="name" autoComplete="name"
          hint={role === 'vendor' ? 'Logged-in buyers will see this so they know who to ask for.' : undefined} required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters`} required />
        {role === 'vendor' && (
          <>
            <Field label="Business name" name="businessName" hint="Everyone can see this." required />
            <Field label="Room number" name="roomNum" hint="Only logged-in users can see this." required />
            <Field label="WhatsApp number" name="whatsapp" type="tel" autoComplete="tel"
              hint="Optional. Logged-in buyers can message you here." />
            <Field label="What do you sell? (optional)" name="businessDescription" multiline rows="3" maxLength="250" />
          </>
        )}
        <ErrorMessage message={error} />
        <button className="button" disabled={saving}>{saving ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </div>
  )
}
