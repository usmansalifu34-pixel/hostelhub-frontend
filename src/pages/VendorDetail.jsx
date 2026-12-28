import { useParams, useSearchParams } from 'react-router-dom'
import { productsPath, vendorName } from '../api.js'
import { useFetch } from '../useFetch.js'
import { useVendors } from '../useVendors.js'
import Pager from '../components/Pager.jsx'
import ProductCard from '../components/ProductCard.jsx'
import RoomPlate from '../components/RoomPlate.jsx'
import ShareButton from '../components/ShareButton.jsx'
import { ErrorMessage, Loading, OpenBadge } from '../components/Status.jsx'

export default function VendorDetail() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, parseInt(params.get('page')) || 1)

  // There is no "get one vendor" endpoint, so pick this one from the list.
  const vendorList = useVendors()
  const vendor = vendorList.vendors?.find((v) => v._id === id)
  const { data, error, loading, reload } = useFetch(productsPath({ vendorId: id, page }))

  if (vendorList.loading) return <Loading />
  if (vendorList.error) return <ErrorMessage message={vendorList.error} onRetry={vendorList.reload} />
  if (!vendor) return <p>This vendor isn't available right now.</p>

  return (
    <>
      <div className="row">
        <h1>{vendorName(vendor)}</h1>
        <OpenBadge isOpen={vendor.isOpen} />
      </div>
      {vendor.businessDescription && <p>{vendor.businessDescription}</p>}
      {!vendor.isOpen && <p>Closed right now. Check back before you walk over.</p>}
      <RoomPlate vendor={vendor} />
      <ShareButton vendor={vendor} label="Share" />

      <h2>Products</h2>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Loading />}
      {!loading && data && (
        <>
          {data.products.length === 0 && (
            <p className="muted">{page > 1 ? 'No more products.' : 'No products yet.'}</p>
          )}
          <ul className="grid">
            {data.products.map((product) => <ProductCard key={product._id} product={product} />)}
          </ul>
          <Pager page={page} count={data.products.length} onChange={(p) => setParams({ page: p })} />
        </>
      )}
    </>
  )
}
