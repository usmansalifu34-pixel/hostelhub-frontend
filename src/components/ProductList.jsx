import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api, PAGE_SIZE, productsPath } from '../api.js'
import ProductCard from './ProductCard.jsx'
import { ErrorMessage, Loading } from './Status.jsx'

const savedLists = new Map() // history entry -> products already loaded, for the back button

// Loads more products as the user scrolls. Give it key={location.key} so that
// a new search or sort starts a new list.
export default function ProductList({ name, sort, vendorId, vendors }) {
  const { key } = useLocation()
  const [list, setList] = useState(() => savedLists.get(key) || { products: [], nextPage: 1, done: false })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false) // stops the same page being requested twice
  const bottom = useRef(null)

  async function loadMore() {
    if (busy.current) return
    busy.current = true
    setLoading(true)
    setError('')
    try {
      const { products } = await api(productsPath({ name, sort, vendorId, page: list.nextPage }))
      // If someone adds a product meanwhile, the pages shift and repeat some items.
      const seen = new Set(list.products.map((product) => product._id))
      setList({
        products: [...list.products, ...products.filter((product) => !seen.has(product._id))],
        nextPage: list.nextPage + 1,
        done: products.length < PAGE_SIZE, // a page that isn't full is the last one
      })
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
    busy.current = false
  }

  useEffect(() => {
    savedLists.set(key, list)
  }, [key, list])

  // Load the first page, then load more whenever the bottom of the list is close.
  useEffect(() => {
    if (list.done || error) return
    if (list.nextPage === 1) {
      loadMore()
      return
    }
    if (!('IntersectionObserver' in window)) return // the button still works
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && loadMore(),
      { rootMargin: '400px' },
    )
    observer.observe(bottom.current)
    return () => observer.disconnect()
  }, [list, error])

  return (
    <>
      {list.done && list.products.length === 0 && (
        <p className="muted">{name ? `Nothing found for "${name}".` : 'No products yet.'}</p>
      )}
      <ul className="grid">
        {list.products.map((product) => (
          <ProductCard key={product._id} product={product} vendor={vendors?.find((v) => v._id === product.vendor)} />
        ))}
      </ul>
      <div className="load-more" ref={bottom}>
        <ErrorMessage message={error} onRetry={loadMore} />
        {loading && <Loading />}
        {!loading && !error && !list.done && list.nextPage > 1 && (
          <button type="button" className="button secondary" onClick={loadMore}>Load more</button>
        )}
      </div>
    </>
  )
}
