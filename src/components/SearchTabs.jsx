import { NavLink } from 'react-router-dom'

// Products/Vendors tabs with one search box that searches the current tab.
export default function SearchTabs({ label, name, onSearch }) {
  function handleSubmit(event) {
    event.preventDefault()
    onSearch(new FormData(event.target).get('name').trim())
  }

  return (
    <div className="search-tabs">
      <nav className="tabs" aria-label="Browse">
        <NavLink to="/" end>Products</NavLink>
        <NavLink to="/vendors">Vendors</NavLink>
      </nav>
      <form className="search" role="search" onSubmit={handleSubmit}>
        <input key={name} type="search" name="name" defaultValue={name} placeholder={label} aria-label={label} />
        <button className="button">Search</button>
      </form>
    </div>
  )
}
