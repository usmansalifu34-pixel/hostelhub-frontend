import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import ProductForm from '../components/ProductForm.jsx'

export default function NewProduct() {
  const navigate = useNavigate()

  async function createProduct(form) {
    await api('/products', { method: 'POST', body: form })
    navigate('/dashboard', { state: { productAdded: true } })
  }

  return (
    <div className="narrow">
      <p><Link to="/dashboard">Back to dashboard</Link></p>
      <h1>Add a product</h1>
      <ProductForm submitLabel="Add product" onSubmit={createProduct} />
    </div>
  )
}
