import { Link, NavLink, useNavigate } from 'react-router-dom'
import { APP_NAME } from '../api.js'
import { useAuth } from '../AuthContext.jsx'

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
        <Link to="/" className="logo">{APP_NAME}</Link>
        {user?.role === 'vendor' && <NavLink to="/dashboard">Dashboard</NavLink>}
        {!loading && !user && <NavLink to="/login">Log in</NavLink>}
        {!loading && !user && <Link to="/register" className="sign-up">Sign up</Link>}
        {user && <button type="button" onClick={handleLogout}>Log out</button>}
      </nav>
    </header>
  )
}
