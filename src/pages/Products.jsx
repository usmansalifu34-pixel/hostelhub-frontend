import { useLocation } from 'react-router-dom'
import { HOSTEL_NAME, SLOGAN } from '../api.js'
import { useFilters } from '../useFilters.js'
import { useVendors } from '../useVendors.js'
import OpenNow from '../components/OpenNow.jsx'
import ProductList from '../components/ProductList.jsx'
import SearchTabs from '../components/SearchTabs.jsx'

// The name in the URL -> the API's sort value. _id keeps equal prices in a fixed order.
const SORTS = { newest: '-_id', 'price-low': 'price,_id', 'price-high': '-price,_id' }

export default function Products() {
  const { key } = useLocation()
  const [params, setFilter] = useFilters()
  const name = params.get('name') || ''
  const sort = Object.keys(SORTS).includes(params.get('sort')) ? params.get('sort') : 'newest'
  const { vendors } = useVendors() // products only carry a vendor id

  return (
    <>
      <h1>{SLOGAN || 'For sale in the hostel'}</h1>
      <p className="muted">Connecting {HOSTEL_NAME} vendors to residents.</p>
      <p>Find what you need, check the seller is open, then message them or go to their room.</p>
      <SearchTabs label="Search products" name={name} onSearch={(text) => setFilter('name', text)} />
      {!name && <OpenNow vendors={vendors} />}

      {SLOGAN && <h2>For sale in the hostel</h2>}
      <div className="sort">
        <label htmlFor="sort">Sort by</label>
        <select id="sort" value={sort}
          onChange={(e) => setFilter('sort', e.target.value === 'newest' ? '' : e.target.value)}>
          <option value="newest">Newest</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
        </select>
      </div>
      <ProductList key={key} name={name} sort={SORTS[sort]} vendors={vendors} />
    </>
  )
}
