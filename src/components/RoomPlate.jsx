import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'

// A room number drawn like a small door plate.
export function RoomNumber({ roomNum }) {
  return <span className="room-plate">Room {roomNum}</span>
}

// The room number for logged-in users, or a login link for visitors.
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
  return <RoomNumber roomNum={vendor.roomNum} />
}
