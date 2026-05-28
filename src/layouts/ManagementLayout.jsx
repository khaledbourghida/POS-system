import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/management/Sidebar';

const ManagementLayout = () => {
  return (
    <div className="management-layout">
      <Sidebar />
      <main className="management-content">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default ManagementLayout;
