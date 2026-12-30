import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api.js'
import { getSaved, removeSaved, save } from './storage.js'

const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // /vendor/profile works for customers too, and it includes role and status.
  async function loadUser() {
    setError('')
    try {
      const { profile } = await api('/vendor/profile')
      setUser(profile)
      return profile
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  // On page load, use the saved token to find out who this is.
  useEffect(() => {
    if (getSaved('token')) loadUser().catch(() => {})
    else setLoading(false)
  }, [])

  async function saveToken(token) {
    save('token', token)
    return loadUser()
  }

  async function login(email, password) {
    const { token } = await api('/auth/login', { method: 'POST', body: { email, password } })
    return saveToken(token)
  }

  async function verifyEmail(email, code) {
    const { token } = await api('/auth/email/verify', { method: 'POST', body: { email, code } })
    return saveToken(token)
  }

  function logout() {
    removeSaved('token')
    setUser(null)
    setError('')
  }

  const value = { user, setUser, loading, error, loadUser, login, verifyEmail, logout }
  return <AuthContext value={value}>{children}</AuthContext>
}
