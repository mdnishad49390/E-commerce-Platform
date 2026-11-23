import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_BASE_URL, getAccessToken } from '../../utils/auth'

export default function AdminBrands() {
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const loadBrands = () => {
    const token = getAccessToken()
    if (!token) {
      navigate('/login')
      return
    }

    fetch(`${API_BASE_URL}/api/admin/brands/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (response.status === 403) {
          throw new Error('Access denied. Admin privileges required.')
        }
        if (!response.ok) {
          throw new Error('Failed to load brands.')
        }
        return response.json()
      })
      .then((data) => {
        setBrands(data.results || data)
        setError('')
      })
      .catch((fetchError) => {
        setError(fetchError.message)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadBrands()
  }, [])

  return (
    <div className="admin-page">
      <div className="admin-toolbar" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link to="/admin/categories" className="secondary-button" style={{ textDecoration: 'none' }}>Categories</Link>
          <Link to="/admin/brands" className="primary-button" style={{ textDecoration: 'none' }}>Brands</Link>
        </div>
        <Link to="/admin/brands/add" className="primary-button">+ Add Brand</Link>
      </div>

      {loading ? (
        <div className="admin-panel-state">Loading brands...</div>
      ) : error ? (
        <div className="admin-panel-state error">{error}</div>
      ) : (
        <div className="admin-card table-card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Logo</th>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {brands.length === 0 ? (
                  <tr><td colSpan="5">No brands found.</td></tr>
                ) : (
                  brands.map((brand) => (
                    <tr key={brand.id}>
                      <td>
                        {brand.logo ? (
                          <img
                            src={brand.logo.startsWith('http') ? brand.logo : `${API_BASE_URL}${brand.logo}`}
                            alt={brand.name}
                            className="admin-product-thumb"
                          />
                        ) : (
                          <span className="admin-thumb-placeholder">No logo</span>
                        )}
                      </td>
                      <td>{brand.name}</td>
                      <td>{brand.description || '—'}</td>
                      <td>{brand.is_active ? 'Active' : 'Inactive'}</td>
                      <td>
                        <Link to={`/admin/brands/edit/${brand.id}`} className="mini-link">Edit</Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
