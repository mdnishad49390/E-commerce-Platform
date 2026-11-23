import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

export default function AdminSidebar({ isOpen, onClose, onLogout }) {
  const location = useLocation()
  const isCategoriesActive =
    location.pathname.startsWith('/admin/categories') ||
    location.pathname.startsWith('/admin/brands')

  const [categoriesOpen, setCategoriesOpen] = useState(true)

  const navItems = [
    { label: 'Dashboard', path: '/admin', end: true },
    { label: 'Orders', path: '/admin/orders' },
    { label: 'Products', path: '/admin/products' },
    {
      label: 'Categories',
      path: '/admin/categories',
      isGroup: true,
      children: [
        { label: 'All Categories', path: '/admin/categories' },
        { label: 'Brands', path: '/admin/brands' },
      ],
    },
    { label: 'Gift Vouchers', path: '/admin/gift-vouchers' },
    { label: 'Customers', path: '/admin/customers' },
    { label: 'Employees', path: '/admin/employees' },
    { label: 'All Users', path: '/admin/users' },
  ]

  return (
    <aside className={`admin-sidebar ${isOpen ? 'open' : ''}`}>
      <div className="admin-sidebar-header">
        <div>
          <p className="admin-brand-kicker">Management</p>
          <h2>TechMart Admin</h2>
        </div>
        <button type="button" className="admin-close-button" onClick={onClose}>
          ✕
        </button>
      </div>

      <nav className="admin-nav">
        {navItems.map((item) => {
          if (item.isGroup) {
            return (
              <div key={item.label} className="admin-nav-group">
                <button
                  type="button"
                  className={`admin-nav-link admin-nav-parent ${isCategoriesActive ? 'active' : ''}`}
                  onClick={() => setCategoriesOpen((prev) => !prev)}
                >
                  <span>{item.label}</span>
                  <span className="admin-nav-arrow">{categoriesOpen ? '▾' : '▸'}</span>
                </button>

                {categoriesOpen && (
                  <div className="admin-nav-sub">
                    {item.children.map((subItem) => (
                      <NavLink
                        key={subItem.path}
                        to={subItem.path}
                        end={subItem.path === '/admin/categories'}
                        className={({ isActive }) =>
                          `admin-nav-sub-link ${isActive ? 'active' : ''}`
                        }
                        onClick={onClose}
                      >
                        {subItem.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          }

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              {item.label}
            </NavLink>
          )
        })}
      </nav>

      <button
        type="button"
        className="admin-logout-button"
        onClick={onLogout}
      >
        Logout
      </button>
    </aside>
  )
}
