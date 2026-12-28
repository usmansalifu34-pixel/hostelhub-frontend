import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import { whatsappLink } from '../whatsapp.js'

// Opens WhatsApp with a message ready to send. Visitors get a login link instead.
export default function ContactButton({ vendor, message }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return null
  if (!user) {
    return (
      <p className="contact">
        <Link className="button secondary" to="/login" state={{ from: location.pathname }}>
          Log in to contact this vendor
        </Link>
      </p>
    )
  }
  if (!vendor.whatsapp) return null
  return (
    <p className="contact">
      <a className="button" href={whatsappLink(vendor.whatsapp, message)} target="_blank" rel="noopener noreferrer">
        Message on WhatsApp
      </a>
    </p>
  )
}
