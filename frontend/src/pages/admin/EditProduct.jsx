import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { API_BASE_URL, fetchWithTokenRefresh , getAccessToken} from '../../utils/auth'

const getApiErrorMessage = (data) => {
  if (typeof data === 'string') return data
  if (!data || typeof data !== 'object') return ''

  const message = data.detail || data.error
  if (message) return Array.isArray(message) ? message.join(' ') : String(message)

  return Object.entries(data)
    .map(([field, errors]) => `${field}: ${Array.isArray(errors) ? errors.join(' ') : String(errors)}`)
    .join(' ')
}

export default function EditProduct({ apiPrefix = '/api/admin', routeBase = '/admin', employeeMode = false }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [existingImage, setExistingImage] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [form, setForm] = useState({
    name: '',
    category: '',
    brand: '',
    sku: '',
    price: '',
    discount_percentage: '0',
    stock: '',
    description: '',
    is_active: true,
    is_featured: false,
    image: null,
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showBrandModal, setShowBrandModal] = useState(false)
  const [newBrandName, setNewBrandName] = useState('')
  const [newBrandDesc, setNewBrandDesc] = useState('')
  const [brandCreating, setBrandCreating] = useState(false)
  const [brandError, setBrandError] = useState('')

  const handleCreateBrand = async (e) => {
    e.preventDefault()
    if (!newBrandName.trim()) return
    setBrandCreating(true)
    setBrandError('')
    const token = getAccessToken()
    try {
      const response = await fetch(`${API_BASE_URL}${apiPrefix}/brands/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newBrandName.trim(),
          description: newBrandDesc.trim(),
          is_active: true,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.detail || data.error || 'Failed to create brand.')
      }
      setBrands((prev) => [data, ...prev])
      setForm((prev) => ({ ...prev, brand: String(data.id) }))
      setNewBrandName('')
      setNewBrandDesc('')
      setShowBrandModal(false)
    } catch (err) {
      setBrandError(err.message)
    } finally {
      setBrandCreating(false)
    }
  }

  useEffect(() => {
    const token = getAccessToken()

    fetch(`${API_BASE_URL}${apiPrefix}/categories/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => response.json())
      .then((data) => setCategories(data.results || data))
      .catch(() => setCategories([]))

    fetch(`${API_BASE_URL}${apiPrefix}/brands/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => response.json())
      .then((data) => setBrands(data.results || data))
      .catch(() => setBrands([]))

    fetch(`${API_BASE_URL}${apiPrefix}/products/${id}/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load product.')
        return response.json()
      })
      .then((data) => {
        const primaryImage = data.images?.find((image) => image.is_primary) || data.images?.[0]
        setExistingImage(primaryImage?.image || '')
        setForm({
          name: data.name || '',
          category: data.category || data.category_id || '',
          brand: data.brand || data.brand_id || '',
          sku: data.sku || '',
          price: data.price || '',
          discount_percentage: data.discount_percentage ?? 0,
          stock: data.stock || '',
          description: data.description || '',
          is_active: data.is_active ?? true,
          is_featured: data.is_featured ?? false,
          image: null,
        })
      })
      .catch((loadError) => setError(loadError.message))
  }, [id, apiPrefix])

  useEffect(() => {
    if (!form.image) {
      setImagePreview(existingImage)
      return undefined
    }

    const previewUrl = URL.createObjectURL(form.image)
    setImagePreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [form.image, existingImage])

  const handleChange = (event) => {
    const { name, value, type, checked, files } = event.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : type === 'file' ? files[0] : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    const payload = new FormData()
    payload.append('name', form.name)
    payload.append('category', form.category)
    payload.append('brand', form.brand)
    payload.append('sku', form.sku)
    payload.append('price', form.price)
    payload.append('discount_percentage', form.discount_percentage)
    payload.append('stock', form.stock)
    payload.append('description', form.description)
    if (!employeeMode) {
      payload.append('is_active', form.is_active ? 'true' : 'false')
      payload.append('is_featured', form.is_featured ? 'true' : 'false')
    }
    if (form.image) payload.append('images', form.image)

    try {
      const response = await fetchWithTokenRefresh(`${API_BASE_URL}${apiPrefix}/products/${id}/`, {
        method: 'PATCH',
        body: payload,
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 401) {
          const message = 'Session expired. Please login again.'
          navigate('/login', { replace: true, state: { message } })
          return
        }
        if (response.status === 403) {
          throw new Error('You do not have permission to update products.')
        }
        if (response.status === 400) {
          throw new Error(getApiErrorMessage(data) || 'The product details are invalid.')
        }
        if (response.status >= 500) {
          throw new Error('Server error. Please try again.')
        }
        throw new Error(getApiErrorMessage(data) || `Unable to update product (HTTP ${response.status}).`)
      }

      setSuccess('Product updated successfully.')
      window.setTimeout(() => navigate(`${routeBase}/products`), 1200)
    } catch (submitError) {
      if (submitError.status === 401) {
        navigate('/login', {
          replace: true,
          state: { message: 'Session expired. Please login again.' },
        })
        return
      }
      setError(submitError.message)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-card form-card">
        <div className="admin-card-header">
          <h3>Edit Product</h3>
        </div>

        <form onSubmit={handleSubmit} className="admin-form">
          <label>
            Product name
            <input name="name" value={form.name} onChange={handleChange} required />
          </label>

          <label>
            Category
            <select name="category" value={form.category} onChange={handleChange} required>
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>

          <label>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Brand</span>
              <button
                type="button"
                onClick={() => setShowBrandModal(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563eb',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                + Add new brand
              </button>
            </div>
            <select name="brand" value={form.brand} onChange={handleChange} required>
              <option value="">Select brand</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>{brand.name}</option>
              ))}
            </select>
          </label>

          <label>
            SKU
            <input name="sku" value={form.sku} onChange={handleChange} required />
          </label>

          <div className="double-field">
            <label>
              Price
              <input type="number" step="0.01" name="price" value={form.price} onChange={handleChange} required />
            </label>

            <label>
              Discount (%)
              <input type="number" min="0" max="100" name="discount_percentage" value={form.discount_percentage} onChange={handleChange} />
            </label>

            <label>
              Stock
              <input type="number" name="stock" value={form.stock} onChange={handleChange} required />
            </label>
          </div>

          <label>
            Description
            <textarea name="description" rows="5" value={form.description} onChange={handleChange} />
          </label>

          <label>
            Add product image
            <input type="file" name="image" accept="image/*" onChange={handleChange} />
          </label>
          {imagePreview ? <img src={imagePreview.startsWith('blob:') || imagePreview.startsWith('http') ? imagePreview : `${API_BASE_URL}${imagePreview}`} alt="Product preview" className="admin-image-preview" /> : null}

          {!employeeMode ? (
            <>
              <label className="checkbox-row">
                <input type="checkbox" name="is_active" checked={form.is_active} onChange={handleChange} />
                Active product
              </label>
              <label className="checkbox-row">
                <input type="checkbox" name="is_featured" checked={form.is_featured} onChange={handleChange} />
                Featured product
              </label>
            </>
          ) : null}

          {error ? <div className="form-error">{error}</div> : null}
          {success ? <div className="form-success" role="status">{success}</div> : null}

          <div className="form-actions">
            <button type="submit" className="primary-button">Update Product</button>
            <button type="button" className="secondary-button" onClick={() => navigate(`${routeBase}/products`)}>Cancel</button>
          </div>
        </form>
      </div>

      {showBrandModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px',
          }}
          onClick={() => setShowBrandModal(false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '12px',
              padding: '24px',
              width: '100%',
              maxWidth: '440px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', fontWeight: '700' }}>Add New Brand</h3>
            {brandError && <div className="form-error" style={{ marginBottom: '12px' }}>{brandError}</div>}
            <form onSubmit={handleCreateBrand} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontWeight: '600', fontSize: '14px' }}>
                Brand Name *
                <input
                  type="text"
                  placeholder="e.g. Apple, Samsung, Sony"
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  required
                  autoFocus
                  style={{
                    border: '1px solid #d1d5db',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '14px',
                  }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontWeight: '600', fontSize: '14px' }}>
                Description (Optional)
                <textarea
                  placeholder="Brief description of the brand"
                  value={newBrandDesc}
                  onChange={(e) => setNewBrandDesc(e.target.value)}
                  rows="3"
                  style={{
                    border: '1px solid #d1d5db',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '14px',
                    resize: 'vertical',
                  }}
                />
              </label>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowBrandModal(false)}
                  className="secondary-button"
                  style={{ padding: '8px 16px', fontSize: '14px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={brandCreating}
                  className="primary-button"
                  style={{ padding: '8px 16px', fontSize: '14px' }}
                >
                  {brandCreating ? 'Creating...' : 'Create Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
