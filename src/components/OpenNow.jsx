import { Link } from 'react-router-dom'
import { vendorName } from '../api.js'

export default function OpenNow({ vendors }) {
  if (!vendors) return null
  const open = vendors.filter((vendor) => vendor.isOpen)

  return (
    <section className="open-now">
      <h2>Open now</h2>
      {open.length === 0 && <p className="muted">No vendors are open right now.</p>}
      {open.length > 0 && (
        <ul>
          {open.map((vendor) => (
            <li key={vendor._id}>
              <Link className="badge open" to={`/vendors/${vendor._id}`}>{vendorName(vendor)}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
