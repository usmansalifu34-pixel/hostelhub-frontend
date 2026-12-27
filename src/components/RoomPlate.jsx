import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'

// Looks like the number on a hostel door. Visitors get a login link instead.
export default function RoomPlate({ vendor }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return null
  if (!user) {
    return (
      <Link className="room-locked" to="/login" state={{ from: location.pathname }}>
        Log in to see the room number
      </Link>
    )
  }
  if (!vendor.roomNum) return <p className="muted">This vendor hasn't added a room number yet.</p>
  return (
    <div className="room-plate">
      <span>Room</span>
      <strong>{vendor.roomNum}</strong>
    </div>
  )
}
