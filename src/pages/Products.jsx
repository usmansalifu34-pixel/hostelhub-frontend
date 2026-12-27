import { useSearchParams } from 'react-router-dom'
import { productsPath } from '../api.js'
import { useFetch } from '../useFetch.js'
import { useVendors } from '../useVendors.js'
import Pager from '../components/Pager.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { ErrorMessage, Loading } from '../components/Status.jsx'

export default function Products() {
  // Search and page live in the URL, so the back button and shared links work.
  const [params, setParams] = useSearchParams()
  const name = params.get('name') || ''
  const page = Math.max(1, parseInt(params.get('page')) || 1)

  const { data, error, loading, reload } = useFetch(productsPath({ name, page }))
  const { vendors } = useVendors() // products only carry a vendor id

  function handleSearch(event) {
    event.preventDefault()
    const text = new FormData(event.target).get('name').trim()
    setParams(text ? { name: text } : {})
  }

  function changePage(newPage) {
    setParams(name ? { name, page: newPage } : { page: newPage })
  }

  return (
    <>
      <h1>For sale in the hostel</h1>
      <form className="search" role="search" onSubmit={handleSearch}>
        <input key={name} type="search" name="name" defaultValue={name}
          placeholder="Search products" aria-label="Search products" />
        <button className="button">Search</button>
      </form>

      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Loading />}
      {!loading && data && (
        <>
          {data.products.length === 0 && (
            <p className="muted">
              {page > 1 ? 'No more products.' : name ? `Nothing found for "${name}".` : 'No products yet.'}
            </p>
          )}
          <ul className="grid">
            {data.products.map((product) => (
              <ProductCard key={product._id} product={product}
                vendor={vendors?.find((v) => v._id === product.vendor)} />
            ))}
          </ul>
          <Pager page={page} count={data.products.length} onChange={changePage} />
        </>
      )}
    </>
  )
}
