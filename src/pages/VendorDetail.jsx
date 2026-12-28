import { useLocation, useParams } from 'react-router-dom'
import { APP_NAME, vendorName } from '../api.js'
import { useVendors } from '../useVendors.js'
import ContactButton from '../components/ContactButton.jsx'
import ProductList from '../components/ProductList.jsx'
import RoomPlate from '../components/RoomPlate.jsx'
import ShareButton from '../components/ShareButton.jsx'
import { ErrorMessage, Loading, OpenBadge } from '../components/Status.jsx'

export default function VendorDetail() {
  const { id } = useParams()
  const { key } = useLocation()

  // There is no "get one vendor" endpoint, so pick this one from the list.
  const vendorList = useVendors()
  const vendor = vendorList.vendors?.find((v) => v._id === id)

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
      <ContactButton vendor={vendor} message={`Hi, I found you on ${APP_NAME}.`} />
      <ShareButton vendor={vendor} label="Share" />

      <h2>Products</h2>
      <ProductList key={key} vendorId={id} />
    </>
  )
}
