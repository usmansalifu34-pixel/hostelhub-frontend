import { Link } from 'react-router-dom'
import { formatPrice, vendorName } from '../api.js'
import { OpenBadge } from './Status.jsx'

export default function ProductCard({ product, vendor }) {
  return (
    <li className="card">
      <Link to={`/products/${product._id}`}>
        <img src={product.image} alt="" loading="lazy" />
        <div className="card-body">
          <h3>{product.name}</h3>
          <p className="price">{formatPrice(product.price)}</p>
          {!product.inStock && <p className="out-of-stock">Out of stock</p>}
          {vendor && (
            <p className="card-vendor">
              <span>{vendorName(vendor)}</span>
              <OpenBadge isOpen={vendor.isOpen} />
            </p>
          )}
        </div>
      </Link>
    </li>
  )
}
