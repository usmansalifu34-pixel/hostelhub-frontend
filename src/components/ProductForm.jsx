import { useState } from 'react'
import { shrinkImage } from '../shrinkImage.js'
import Field from './Field.jsx'
import { ErrorMessage } from './Status.jsx'

// Used for both adding and editing. onSubmit receives the FormData to send.
export default function ProductForm({ product, submitLabel, onSubmit }) {
  const [inStock, setInStock] = useState(product?.inStock ?? true)
  const [description, setDescription] = useState(product?.description ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.target)
    form.set('inStock', inStock) // an unticked checkbox is left out of FormData

    setError('')
    setSaving(true)
    try {
      const image = form.get('image')
      if (image?.size) form.set('image', await shrinkImage(image))
      else form.delete('image')
      await onSubmit(form)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Product name" name="name" defaultValue={product?.name} required />
      <Field label="Price (₦)" name="price" type="number" inputMode="decimal" min="0" step="any"
        defaultValue={product?.price} required />
      <Field label="Description" name="description" multiline rows="3" maxLength="160"
        value={description} onChange={(e) => setDescription(e.target.value)}
        hint={`${description.length}/160`} required />
      {product && <img className="form-image" src={product.image} alt="Current product" />}
      <Field label={product ? 'Replace photo (optional)' : 'Photo'} name="image" type="file"
        accept="image/*" required={!product} />
      <label className="checkbox">
        <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
        In stock
      </label>
      <ErrorMessage message={error} />
      <button className="button" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
    </form>
  )
}
