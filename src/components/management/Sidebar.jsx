import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  ArrowLeftRight, 
  History, 
  Users, 
  Settings, 
  ArrowLeft
} from 'lucide-react';

const Sidebar = () => {
  const menuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/dashboard/products', icon: Package, label: 'Products' },
    { path: '/dashboard/inventory', icon: ArrowLeftRight, label: 'Inventory' },
    { path: '/dashboard/sales', icon: History, label: 'Sales History' },
    { path: '/dashboard/customers', icon: Users, label: 'Customers' },
    { path: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <aside className="management-sidebar">
      <div className="sidebar-header">
        <h2>POS System</h2>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Management Panel</p>
      </div>

      <nav className="sidebar-nav">
        {menuItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/dashboard'}
            className={({ isActive }) => 
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            <item.icon />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <NavLink 
          to="/" 
          className="sidebar-link"
        >
          <ArrowLeft />
          <span>Back to POS</span>
        </NavLink>
      </div>
    </aside>
  );
};

export default Sidebar;
