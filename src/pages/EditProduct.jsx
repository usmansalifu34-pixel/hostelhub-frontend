import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useFetch } from '../useFetch.js'
import ProductForm from '../components/ProductForm.jsx'
import { ErrorMessage, Loading } from '../components/Status.jsx'

export default function EditProduct() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useFetch(`/products/${id}`)

  async function updateProduct(form) {
    await api(`/products/${id}`, { method: 'PATCH', body: form })
    navigate('/dashboard')
  }

  return (
    <div className="narrow">
      <p><Link to="/dashboard">Back to dashboard</Link></p>
      <h1>Edit product</h1>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Loading />}
      {!loading && data && <ProductForm product={data.product} submitLabel="Save changes" onSubmit={updateProduct} />}
    </div>
  )
}
