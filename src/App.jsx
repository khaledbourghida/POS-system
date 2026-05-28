import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import POSPage from './pages/POSPage';
import ManagementLayout from './layouts/ManagementLayout';
import DashboardPage from './pages/dashboard/DashboardPage';
import ProductsPage from './pages/dashboard/ProductsPage';
import InventoryPage from './pages/dashboard/InventoryPage';
import SalesHistoryPage from './pages/dashboard/SalesHistoryPage';
import CustomersPage from './pages/dashboard/CustomersPage';
import SettingsPage from './pages/dashboard/SettingsPage';

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<POSPage />} />
        
        <Route path="/dashboard" element={<ManagementLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="sales" element={<SalesHistoryPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </Router>
  );
};

export default App;
