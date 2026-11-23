import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL, clearAuthData, fetchWithTokenRefresh, getAccessToken } from '../../utils/auth'

const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const allowedImageExtensions = new Set(['jpg', 'jpeg', 'png', 'webp'])
const allowedImageTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const getApiErrorMessage = (data) => {
  if (typeof data === 'string') return data
  if (!data || typeof data !== 'object') return ''

  const message = data.detail || data.error
  if (message) return Array.isArray(message) ? message.join(' ') : String(message)

  return Object.entries(data)
    .map(([field, errors]) => `${field}: ${Array.isArray(errors) ? errors.join(' ') : String(errors)}`)
    .join(' ')
}

const initialForm = {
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
}

const getFileIdentity = (file) => `${file.name}:${file.size}:${file.lastModified}:${file.type}`

export default function AddProduct({ apiPrefix = '/api/admin', routeBase = '/admin', employeeMode = false }) {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const selectedImagesRef = useRef([])
  const imageIdRef = useRef(0)
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [form, setForm] = useState(initialForm)
  const [images, setImages] = useState([])
  const [primaryImageId, setPrimaryImageId] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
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
  }, [apiPrefix])

  useEffect(() => () => {
    selectedImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
  }, [])

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const addImages = (fileList) => {
    const currentImages = selectedImagesRef.current
    const knownFiles = new Set(currentImages.map(({ file }) => getFileIdentity(file)))
    const additions = []
    const validationErrors = new Set()

    Array.from(fileList).forEach((file) => {
      const extension = file.name.split('.').pop()?.toLowerCase()
      if (!allowedImageExtensions.has(extension) || (file.type && !allowedImageTypes.has(file.type.toLowerCase()))) {
        validationErrors.add('Only JPG, JPEG, PNG and WEBP images are allowed.')
        return
      }
      if (file.size > MAX_IMAGE_SIZE) {
        validationErrors.add('Image size must be 5MB or less.')
        return
      }

      const identity = getFileIdentity(file)
      if (knownFiles.has(identity)) return
      knownFiles.add(identity)
      additions.push({
        id: ++imageIdRef.current,
        file,
        previewUrl: URL.createObjectURL(file),
      })
    })

    if (additions.length) {
      const nextImages = [...currentImages, ...additions]
      selectedImagesRef.current = nextImages
      setImages(nextImages)
      if (currentImages.length === 0) setPrimaryImageId(additions[0].id)
      setSuccess('')
    }

    if (validationErrors.size) {
      setError(Array.from(validationErrors).join(' '))
    } else if (additions.length) {
      setError('')
    }
  }

  const removeImage = (imageId) => {
    const removedImage = selectedImagesRef.current.find((image) => image.id === imageId)
    if (removedImage) URL.revokeObjectURL(removedImage.previewUrl)

    const nextImages = selectedImagesRef.current.filter((image) => image.id !== imageId)
    selectedImagesRef.current = nextImages
    setImages(nextImages)
    if (primaryImageId === imageId) setPrimaryImageId(nextImages[0]?.id ?? null)
  }

  const handleDropzoneKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      fileInputRef.current?.click()
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    const token = getAccessToken()

    const payload = new FormData()
    payload.append('name', form.name)
    payload.append('category', form.category)
    payload.append('brand', form.brand)
    payload.append('sku', form.sku)
    payload.append('price', form.price)
    payload.append('discount_percentage', form.discount_percentage)
    payload.append('stock', form.stock)
    payload.append('description', form.description)
    payload.append('is_active', form.is_active ? 'true' : 'false')
    payload.append('is_featured', form.is_featured ? 'true' : 'false')
    images.forEach(({ file }) => payload.append('images', file))
    if (images.length) {
      payload.append('primary_image_index', String(images.findIndex((image) => image.id === primaryImageId)))
    }

    try {
      if (!token) {
        clearAuthData()
        throw new Error('Authentication failed. Please login again.')
      }

      const productUrl = `${API_BASE_URL}${apiPrefix}/products/`
      const response = await fetchWithTokenRefresh(productUrl, {
        method: 'POST',
        body: payload,
      })

      if (response.status === 401) {
        clearAuthData()
        throw new Error('Authentication failed. Please login again.')
      }

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        const apiMessage = getApiErrorMessage(data)
        if (response.status === 403) {
          throw new Error('You do not have permission to create products.')
        }
        if (response.status === 400) {
          throw new Error(apiMessage || 'The product details are invalid.')
        }
        if (response.status >= 500) {
          throw new Error(apiMessage || `Server error (${response.status}). Please try again.`)
        }
        throw new Error(apiMessage || `Unable to create product (HTTP ${response.status}).`)
      }

      selectedImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
      selectedImagesRef.current = []
      setImages([])
      setPrimaryImageId(null)
      setForm(initialForm)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setSuccess('Product added successfully.')
      window.setTimeout(() => navigate(`${routeBase}/products`), 1200)
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-card form-card">
        <div className="admin-card-header">
          <h3>Add Product</h3>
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

          <section className="product-image-upload" aria-labelledby="product-image-heading">
            <h4 id="product-image-heading">Product Images</h4>
            <input
              ref={fileInputRef}
              className="product-image-file-input"
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              multiple
              aria-label="Choose product image files"
              onChange={(event) => {
                addImages(event.target.files)
                event.target.value = ''
              }}
            />
            <div
              className={`product-image-dropzone${isDragging ? ' is-dragging' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Upload product images"
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={handleDropzoneKeyDown}
              onDragEnter={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
                setIsDragging(true)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                setIsDragging(false)
                addImages(event.dataTransfer.files)
              }}
            >
              <span className="product-image-upload-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v4A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <strong>{isDragging ? 'Drop images here' : 'Drag & Drop Product Images Here'}</strong>
              <span>or click to browse</span>
              <small>PNG, JPG, JPEG, WEBP · Maximum 5MB per image · Multiple images allowed</small>
            </div>

            {error ? <div className="product-image-error" role="alert">{error}</div> : null}
            {success ? <div className="product-image-success" role="status">{success}</div> : null}

            {images.length > 0 ? (
              <div className="product-image-preview-grid" aria-label="Selected product images">
                {images.map((image) => {
                  const isPrimary = image.id === primaryImageId
                  return (
                    <article className="product-image-preview-card" key={image.id}>
                      <div className="product-image-preview-frame">
                        <img src={image.previewUrl} alt={`Preview of ${image.file.name}`} />
                        {isPrimary ? <span className="product-image-primary-badge">Primary</span> : null}
                      </div>
                      <div className="product-image-preview-info">
                        <span className="product-image-filename" title={image.file.name}>{image.file.name}</span>
                        {isPrimary ? (
                          <span className="product-image-primary-label">Primary Image</span>
                        ) : (
                          <button type="button" className="product-image-text-button" onClick={() => setPrimaryImageId(image.id)}>
                            Set as Primary
                          </button>
                        )}
                        <button
                          type="button"
                          className="product-image-remove-button"
                          aria-label={`Remove ${image.file.name}`}
                          onClick={() => removeImage(image.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : null}
          </section>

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

          <div className="form-actions">
            <button type="submit" className="primary-button" disabled={isSubmitting || Boolean(success)}>
              {isSubmitting ? `Uploading ${images.length} image${images.length === 1 ? '' : 's'}...` : 'Save Product'}
            </button>
            <button type="button" className="secondary-button" disabled={isSubmitting} onClick={() => navigate(`${routeBase}/products`)}>Cancel</button>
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
