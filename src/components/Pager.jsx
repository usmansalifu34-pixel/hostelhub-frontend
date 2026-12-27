import { PAGE_SIZE } from '../api.js'

// The API gives no total, so a page that isn't full must be the last one.
export default function Pager({ page, count, onChange }) {
  const isLast = count < PAGE_SIZE
  if (page === 1 && isLast) return null
  return (
    <div className="pager">
      <button type="button" className="button secondary" disabled={page === 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>Page {page}</span>
      <button type="button" className="button secondary" disabled={isLast} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  )
}
