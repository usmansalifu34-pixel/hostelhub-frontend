export function Loading() {
  return <p className="muted" role="status">Loading…</p>
}

export function ErrorMessage({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="message error" role="alert">
      <p>{message}</p>
      {onRetry && <button type="button" className="button secondary" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function OpenBadge({ isOpen }) {
  return <span className={isOpen ? 'badge open' : 'badge closed'}>{isOpen ? 'Open' : 'Closed'}</span>
}
