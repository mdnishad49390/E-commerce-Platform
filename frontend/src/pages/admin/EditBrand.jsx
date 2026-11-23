import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { API_BASE_URL, getAccessToken } from '../../utils/auth'

export default function EditBrand() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    description: '',
    is_active: true,
    logo: null,
  })
  const [error, setError] = useState('')

  useEffect(() => {
    const token = getAccessToken()

    fetch(`${API_BASE_URL}/api/admin/brands/${id}/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load brand.')
        return response.json()
      })
      .then((data) => {
        setForm({
          name: data.name || '',
          description: data.description || '',
          is_active: data.is_active ?? true,
          logo: null,
        })
      })
      .catch((loadError) => setError(loadError.message))
  }, [id])

  const handleChange = (event) => {
    const { name, value, type, checked, files } = event.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : type === 'file' ? files[0] : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const token = getAccessToken()

    const payload = new FormData()
    payload.append('name', form.name)
    payload.append('description', form.description)
    payload.append('is_active', form.is_active ? 'true' : 'false')
    if (form.logo) payload.append('logo', form.logo)

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/brands/${id}/`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: payload,
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.detail || data.error || 'Unable to update brand.')
      }

      navigate('/admin/brands')
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-card form-card">
        <div className="admin-card-header">
          <h3>Edit Brand</h3>
        </div>

        <form onSubmit={handleSubmit} className="admin-form">
          <label>
            Brand name
            <input name="name" value={form.name} onChange={handleChange} required />
          </label>

          <label>
            Description
            <textarea name="description" rows="5" value={form.description} onChange={handleChange} />
          </label>

          <label>
            Update logo
            <input type="file" name="logo" accept="image/*" onChange={handleChange} />
          </label>

          <label className="checkbox-row">
            <input type="checkbox" name="is_active" checked={form.is_active} onChange={handleChange} />
            Active brand
          </label>

          {error ? <div className="form-error">{error}</div> : null}

          <div className="form-actions">
            <button type="submit" className="primary-button">Update Brand</button>
            <button type="button" className="secondary-button" onClick={() => navigate('/admin/brands')}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  )
}
