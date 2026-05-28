import React, { useState, useEffect } from 'react';
import { execute, queryOne } from '../../db/database';
import { formatCurrency, generateId } from '../../utils/formatters';
import { Search, Plus, Edit, Trash2, X, User } from 'lucide-react';

const CustomersPage = () => {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  
  // Form State
  const [form, setForm] = useState({
    name: '',
    phone: '',
    balance: '0'
  });

  const loadCustomers = () => {
    try {
      let query = 'SELECT * FROM customers WHERE isActive = 1';
      let params = {};
      
      if (search.trim()) {
        query += ' AND (name LIKE $search OR phone LIKE $search)';
        params['$search'] = `%${search}%`;
      }
      
      query += ' ORDER BY name ASC';
      const data = execute(query, params);
      setCustomers(data);
    } catch (e) {
      console.error('Failed to load customers:', e);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, [search]);

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setForm({ name: '', phone: '', balance: '0' });
    setShowModal(true);
  };

  const openEdit = (customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      phone: customer.phone || '',
      balance: customer.balance.toString()
    });
    setShowModal(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    try {
      const now = new Date().toISOString();
      const balanceVal = parseFloat(form.balance) || 0;

      if (editingCustomer) {
        // UPDATE
        execute(
          `UPDATE customers 
           SET name = $name, phone = $phone, balance = $balance 
           WHERE id = $id`,
          {
            $id: editingCustomer.id,
            $name: form.name.trim(),
            $phone: form.phone.trim(),
            $balance: balanceVal
          }
        );
      } else {
        // INSERT
        const newId = generateId();
        execute(
          `INSERT INTO customers (id, name, phone, balance, isActive, createdAt)
           VALUES ($id, $name, $phone, $balance, 1, $now)`,
          {
            $id: newId,
            $name: form.name.trim(),
            $phone: form.phone.trim(),
            $balance: balanceVal,
            $now: now
          }
        );
      }
      setShowModal(false);
      loadCustomers();
    } catch (e) {
      console.error('Failed to save customer:', e);
    }
  };

  const handleDelete = (id) => {
    if (confirm('Are you sure you want to delete this customer?')) {
      try {
        execute('UPDATE customers SET isActive = 0 WHERE id = $id', { $id: id });
        loadCustomers();
      } catch (e) {
        console.error('Failed to delete customer:', e);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Customers</h1>
          <p className="text-muted text-sm">Manage customer information and track their outstanding balances / debt.</p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenAdd}>
          <Plus size={18} className="me-2" /> Add Customer
        </button>
      </div>

      {/* Toolbar */}
      <div className="bg-surface p-4 rounded-xl border border-border flex flex-col md:flex-row gap-4 justify-between items-stretch">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
          <input
            type="text"
            className="input w-full ps-10"
            placeholder="Search by name or phone number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Customer List */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface text-muted text-sm">
                <th className="p-4 font-medium">Customer Details</th>
                <th className="p-4 font-medium">Phone</th>
                <th className="p-4 font-medium text-right">Balance / Debt</th>
                <th className="p-4 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.length === 0 ? (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-muted">
                    <User size={48} className="mx-auto mb-3 opacity-30" />
                    <p>No customers found. Click "Add Customer" to create one.</p>
                  </td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr key={customer.id} className="border-b border-border hover:bg-surface-alt transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary-accent/10 text-primary-accent flex items-center justify-center font-bold">
                          {customer.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span className="font-semibold block">{customer.name}</span>
                          <span className="text-xs text-muted">ID: {customer.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-medium">{customer.phone || '-'}</td>
                    <td className="p-4 text-right font-mono font-bold">
                      <span className={customer.balance > 0 ? 'text-accent-danger' : 'text-accent-success'}>
                        {formatCurrency(customer.balance, true)}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-center items-center gap-2">
                        <button
                          className="btn btn-ghost btn-sm btn-icon text-secondary"
                          onClick={() => openEdit(customer)}
                          title="Edit Customer"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          className="btn btn-ghost btn-sm btn-icon text-accent-danger"
                          onClick={() => handleDelete(customer.id)}
                          title="Delete Customer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal modal-md">
            <div className="modal-header">
              <h2>{editingCustomer ? 'Edit Customer' : 'Add New Customer'}</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Customer Name *</label>
                  <input
                    type="text"
                    className="input w-full"
                    required
                    placeholder="Enter customer name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Phone Number</label>
                  <input
                    type="text"
                    className="input w-full"
                    placeholder="e.g., +213 555 12 34 56"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Balance / Outstanding Debt</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      className="input w-full"
                      placeholder="0.00"
                      value={form.balance}
                      onChange={(e) => setForm({ ...form, balance: e.target.value })}
                    />
                  </div>
                  <span className="text-xs text-muted mt-1 block">
                    Use positive values if the customer owes you money (debt).
                  </span>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomersPage;
