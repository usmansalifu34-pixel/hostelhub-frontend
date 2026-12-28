import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { cleanWhatsapp } from '../whatsapp.js'
import Field from '../components/Field.jsx'
import { ErrorMessage } from '../components/Status.jsx'

export default function EditProfile() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.target))
    for (const key in body) body[key] = body[key].trim()
    if (!body.businessName || !body.roomNum) return setError('Enter your business name and room number.')
    try {
      body.whatsapp = cleanWhatsapp(body.whatsapp) // '' clears the saved number
    } catch (err) {
      return setError(err.message)
    }

    setError('')
    setSaving(true)
    try {
      const data = await api('/vendor/profile', { method: 'PATCH', body })
      setUser(data.user)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="narrow">
      <p><Link to="/dashboard">Back to dashboard</Link></p>
      <h1>Edit profile</h1>
      <form onSubmit={handleSubmit}>
        <Field label="Business name" name="businessName" defaultValue={user.businessName}
          hint="This is the name visitors will see." required />
        <Field label="Room number" name="roomNum" defaultValue={user.roomNum}
          hint="Only logged-in users can see this." required />
        <Field label="WhatsApp number" name="whatsapp" type="tel" autoComplete="tel" defaultValue={user.whatsapp}
          hint="Optional. Logged-in buyers can message you here." />
        <Field label="What do you sell? (optional)" name="businessDescription" multiline rows="4" maxLength="250"
          defaultValue={user.businessDescription} />
        <ErrorMessage message={error} />
        <button className="button" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </div>
  )
}
