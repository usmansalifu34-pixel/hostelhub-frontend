import { Link } from 'react-router-dom'
import { vendorName } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { useFilters } from '../useFilters.js'
import { useVendors } from '../useVendors.js'
import { RoomNumber } from '../components/RoomPlate.jsx'
import SearchTabs from '../components/SearchTabs.jsx'
import { ErrorMessage, Loading, OpenBadge } from '../components/Status.jsx'

export default function Vendors() {
  const { user, loading: authLoading } = useAuth()
  const { vendors, error, loading, reload } = useVendors()

  const [params, setFilter] = useFilters()
  const name = params.get('name') || ''
  const openOnly = params.get('open') === '1'

  // The API can't search vendors, so filter here. Open vendors come first.
  const sorted = (vendors || [])
    .filter((vendor) => vendorName(vendor).toLowerCase().includes(name.toLowerCase()))
    .filter((vendor) => vendor.isOpen || !openOnly)
    .sort((a, b) => Boolean(b.isOpen) - Boolean(a.isOpen))

  return (
    <>
      <h1>Vendors</h1>
      <SearchTabs label="Search vendors" name={name} onSearch={(text) => setFilter('name', text)} />
      <label className="checkbox">
        <button type="button" role="switch" aria-checked={openOnly} className="switch"
          onClick={() => setFilter('open', openOnly ? '' : '1')} />
        Open now
      </label>
      {!user && !authLoading && (
        <p><Link to="/login" state={{ from: '/vendors' }}>Log in to see the room number</Link> for each vendor.</p>
      )}
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Loading />}
      {!loading && vendors?.length === 0 && <p className="muted">No vendors yet.</p>}
      {!loading && vendors?.length > 0 && sorted.length === 0 && (
        <p className="muted">
          {!name ? 'No vendors are open right now.' : `${openOnly ? 'No open vendors' : 'Nothing'} found for "${name}".`}
        </p>
      )}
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
                {vendor.roomNum && <RoomNumber roomNum={vendor.roomNum} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
