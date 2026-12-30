import { Link, NavLink, useNavigate } from 'react-router-dom'
import { APP_NAME } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import ThemeButton from './ThemeButton.jsx'

// Only the JajaHub theme has a crown. Its size and colour are in themes/jaja.css.
const crown = import.meta.env.VITE_THEME === 'jaja' && (
  <svg viewBox="0 0 24 20" aria-hidden="true"><path d="M2 4l5.5 5L12 2l4.5 7L22 4l-2 14H4z" /></svg>
)

export default function Navbar() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <header className="navbar">
      <nav>
        <Link to="/" className="logo">{crown}{APP_NAME}</Link>
        <ThemeButton />
        {user?.role === 'vendor' && <NavLink to="/dashboard">Dashboard</NavLink>}
        {!loading && !user && <NavLink to="/login">Log in</NavLink>}
        {!loading && !user && <Link to="/register" className="sign-up">Sign up</Link>}
        {user && <button type="button" onClick={handleLogout}>Log out</button>}
      </nav>
    </header>
  )
}
