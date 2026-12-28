import { Link, useParams } from 'react-router-dom'
import { APP_NAME, formatPrice, vendorName } from '../api.js'
import { useFetch } from '../useFetch.js'
import { useVendors } from '../useVendors.js'
import ContactButton from '../components/ContactButton.jsx'
import RoomPlate from '../components/RoomPlate.jsx'
import { ErrorMessage, Loading, OpenBadge } from '../components/Status.jsx'

export default function ProductDetail() {
  const { id } = useParams()
  const { data, error, loading, reload } = useFetch(`/products/${id}`)
  const vendorList = useVendors()

  if (loading) return <Loading />
  if (error) return <ErrorMessage message={error} onRetry={reload} />

  const { product } = data
  // The product has no isOpen or roomNum, so find its vendor in the vendor list.
  const vendor = vendorList.vendors?.find((v) => v._id === product.vendor._id)

  return (
    <article className="product">
      <img src={product.image} alt={product.name} />
      <div>
        <h1>{product.name}</h1>
        <p className="price large">{formatPrice(product.price)}</p>
        {!product.inStock && <p className="out-of-stock">Out of stock</p>}
        <p>{product.description}</p>

        <section className="vendor-box">
          {vendorList.loading && <Loading />}
          <ErrorMessage message={vendorList.error} onRetry={vendorList.reload} />
          {vendor && (
            <>
              <div className="row">
                <h2><Link to={`/vendors/${vendor._id}`}>{vendorName(vendor)}</Link></h2>
                <OpenBadge isOpen={vendor.isOpen} />
              </div>
              {!vendor.isOpen && <p>Closed right now. Check back before you walk over.</p>}
              <RoomPlate vendor={vendor} />
              <ContactButton vendor={vendor}
                message={`Hi, I saw ${product.name} (${formatPrice(product.price)}) on ${APP_NAME}. Is it available?`} />
            </>
          )}
          {vendorList.vendors && !vendor && <p>This vendor isn't available right now.</p>}
        </section>
      </div>
    </article>
  )
}
