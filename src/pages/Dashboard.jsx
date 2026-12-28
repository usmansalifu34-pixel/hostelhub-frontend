import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api, formatPrice, productsPath, vendorName } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { useFetch } from '../useFetch.js'
import Pager from '../components/Pager.jsx'
import { RoomNumber } from '../components/RoomPlate.jsx'
import ShareButton from '../components/ShareButton.jsx'
import { ErrorMessage, Loading, OpenBadge } from '../components/Status.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  return (
    <>
      <h1>{vendorName(user)}</h1>
      <OpenSwitch />
      <div className="row room-row">
        {user.roomNum ? <RoomNumber roomNum={user.roomNum} /> : <p>Add your room number so buyers can find you.</p>}
        <Link to="/dashboard/profile">Edit profile</Link>
      </div>
      <ShareButton vendor={user} label="Share my page" />
      <MyProducts />
    </>
  )
}

function OpenSwitch() {
  const { user, setUser } = useAuth()
  const { state } = useLocation()
  const [justAdded, setJustAdded] = useState(Boolean(state?.productAdded))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isOpen = Boolean(user.isOpen)

  async function toggle() {
    setError('')
    setSaving(true)
    try {
      const data = await api('/vendor/profile', { method: 'PATCH', body: { isOpen: !isOpen } })
      setUser(data.user)
      setJustAdded(false)
    } catch (err) {
      setError(err.message)
    }
    setSaving(false)
  }

  return (
    <section>
      <div className="row switch-row">
        <OpenBadge isOpen={isOpen} />
        <button type="button" role="switch" aria-checked={isOpen} aria-label="Open for buyers"
          className="switch" onClick={toggle} disabled={saving} />
      </div>
      {isOpen && <p>Buyers can see you're open. Switch to Closed when you leave your room.</p>}
      {!isOpen && justAdded && (
        <div className="message warning" role="status">
          <p><strong>Product added, but your shop is closed.</strong> Switch to Open so buyers know they can come.</p>
          <button type="button" className="button" onClick={toggle} disabled={saving}>Switch to Open</button>
        </div>
      )}
      {!isOpen && !justAdded && (
        <p className="message warning">
          <strong>You're closed, so buyers won't come to your room.</strong> Tap the switch to go Open when you're ready to sell.
        </p>
      )}
      <ErrorMessage message={error} />
    </section>
  )
}

function MyProducts() {
  const { user } = useAuth()
  const [page, setPage] = useState(1)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const { data, error, loading, reload } = useFetch(productsPath({ vendorId: user._id, page }))

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.name}"? This can't be undone.`)) return
    setDeleteError('')
    setDeletingId(product._id)
    try {
      await api(`/products/${product._id}`, { method: 'DELETE' })
      // If that was the last product on this page, go back one page.
      if (data.products.length === 1 && page > 1) setPage(page - 1)
      else reload()
    } catch (err) {
      setDeleteError(err.message)
    }
    setDeletingId(null)
  }

  return (
    <section>
      <div className="row">
        <h2>Your products</h2>
        <Link className="button" to="/dashboard/products/new">Add product</Link>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      <ErrorMessage message={deleteError} />
      {loading && <Loading />}
      {!loading && data && (
        <>
          {data.products.length === 0 && (
            <p className="muted">{page > 1 ? 'No more products.' : 'Nothing here yet. Add your first product.'}</p>
          )}
          <ul className="my-products">
            {data.products.map((product) => (
              <li key={product._id}>
                <img src={product.image} alt="" loading="lazy" />
                <div>
                  <h3>{product.name}</h3>
                  <p className="price">{formatPrice(product.price)}</p>
                  {!product.inStock && <p className="out-of-stock">Out of stock</p>}
                  <div className="actions">
                    <Link className="button secondary" to={`/dashboard/products/${product._id}/edit`}
                      aria-label={`Edit ${product.name}`}>Edit</Link>
                    <button type="button" className="button danger" disabled={deletingId === product._id}
                      aria-label={`Delete ${product.name}`} onClick={() => handleDelete(product)}>
                      {deletingId === product._id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={page} count={data.products.length} onChange={setPage} />
        </>
      )}
    </section>
  )
}
