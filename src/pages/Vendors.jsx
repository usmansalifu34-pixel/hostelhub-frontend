import { Link } from 'react-router-dom'
import { vendorName } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { useVendors } from '../useVendors.js'
import { ErrorMessage, Loading, OpenBadge } from '../components/Status.jsx'

export default function Vendors() {
  const { user, loading: authLoading } = useAuth()
  const { vendors, error, loading, reload } = useVendors()

  // Open vendors first
  const sorted = [...(vendors || [])].sort((a, b) => Boolean(b.isOpen) - Boolean(a.isOpen))

  return (
    <>
      <h1>Vendors</h1>
      {!user && !authLoading && (
        <p><Link to="/login" state={{ from: '/vendors' }}>Log in to see the room number</Link> for each vendor.</p>
      )}
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Loading />}
      {!loading && vendors?.length === 0 && <p className="muted">No vendors yet.</p>}
      {!loading && (
        <ul className="vendor-list">
          {sorted.map((vendor) => (
            <li key={vendor._id}>
              <Link to={`/vendors/${vendor._id}`}>
                <div className="row">
                  <h2>{vendorName(vendor)}</h2>
                  <OpenBadge isOpen={vendor.isOpen} />
                </div>
                {vendor.businessDescription && <p>{vendor.businessDescription}</p>}
                {vendor.roomNum && <p className="room-line">Room {vendor.roomNum}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
