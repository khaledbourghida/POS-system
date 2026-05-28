import React, { useState, useEffect } from 'react';
import { execute, queryOne } from '../../db/database';
import { formatCurrency, formatDate, generateId } from '../../utils/formatters';
import { 
  ArrowDownRight, 
  ArrowUpRight, 
  ArrowRightLeft, 
  Plus, 
  SlidersHorizontal, 
  AlertTriangle, 
  History, 
  TrendingUp, 
  X,
  PackageCheck
} from 'lucide-react';

const InventoryPage = () => {
  const [activeTab, setActiveTab] = useState('movements'); // 'movements', 'low-stock', 'valuation'
  const [movements, setMovements] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [products, setProducts] = useState([]);
  
  // Valuation metrics
  const [valuation, setValuation] = useState({
    totalItems: 0,
    totalQty: 0,
    totalCost: 0,
    totalRetail: 0,
    potentialProfit: 0
  });

  // Modal control
  const [showAddStockModal, setShowAddStockModal] = useState(false);
  const [showAdjustStockModal, setShowAdjustStockModal] = useState(false);
  
  // Form states
  const [addForm, setAddForm] = useState({
    productId: '',
    quantity: '',
    reference: '',
    notes: ''
  });

  const [adjustForm, setAdjustForm] = useState({
    productId: '',
    newStock: '',
    type: 'adjustment', // 'adjustment', 'damage'
    notes: ''
  });

  const loadData = () => {
    try {
      // 1. Load active products for dropdowns
      const activeProds = execute('SELECT id, name, stock, costPrice, sellingPrice, minStock FROM products WHERE isActive = 1 ORDER BY name ASC');
      setProducts(activeProds);

      // 2. Load stock movements
      const movs = execute(`
        SELECT m.*, p.name as productName, 'Owner' as userName
        FROM stock_movements m
        JOIN products p ON p.id = m.productId
        ORDER BY m.createdAt DESC
        LIMIT 100
      `);
      setMovements(movs);

      // 3. Load low stock items
      const lowStock = execute(`
        SELECT p.*, c.name as categoryName 
        FROM products p
        LEFT JOIN categories c ON c.id = p.categoryId
        WHERE p.stock <= p.minStock AND p.isActive = 1
        ORDER BY p.stock ASC
      `);
      setLowStockProducts(lowStock);

      // 4. Calculate valuation
      const valQuery = execute(`
        SELECT 
          COUNT(*) as totalItems,
          SUM(stock) as totalQty,
          SUM(stock * costPrice) as totalCost,
          SUM(stock * sellingPrice) as totalRetail
        FROM products 
        WHERE isActive = 1
      `);
      
      if (valQuery.length > 0) {
        const q = valQuery[0];
        const cost = q.totalCost || 0;
        const retail = q.totalRetail || 0;
        setValuation({
          totalItems: q.totalItems || 0,
          totalQty: q.totalQty || 0,
          totalCost: cost,
          totalRetail: retail,
          potentialProfit: Math.max(0, retail - cost)
        });
      }

    } catch (e) {
      console.error('Failed to load inventory data:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddStock = (e) => {
    e.preventDefault();
    const { productId, quantity, reference, notes } = addForm;
    if (!productId || !quantity) return;

    try {
      const qtyVal = parseFloat(quantity);
      const product = queryOne('SELECT stock FROM products WHERE id = $id', { $id: productId });
      
      if (product) {
        const prevStock = product.stock;
        const newStock = prevStock + qtyVal;
        const now = new Date().toISOString();
        const movementId = generateId();

        // Update product stock
        execute('UPDATE products SET stock = $newStock, updatedAt = $now WHERE id = $id', {
          $newStock: newStock,
          $id: productId,
          $now: now
        });

        // Insert stock movement
        execute(`
          INSERT INTO stock_movements (id, productId, type, quantity, previousStock, newStock, reference, notes, userId, createdAt)
          VALUES ($id, $productId, 'purchase', $quantity, $prevStock, $newStock, $reference, $notes, '', $now)
        `, {
          $id: movementId,
          $productId: productId,
          $quantity: qtyVal,
          $prevStock: prevStock,
          $newStock: newStock,
          $reference: reference.trim(),
          $notes: notes.trim(),
          $now: now
        });

        setShowAddStockModal(false);
        setAddForm({ productId: '', quantity: '', reference: '', notes: '' });
        loadData();
      }
    } catch (err) {
      console.error('Add stock transaction failed:', err);
    }
  };

  const handleAdjustStock = (e) => {
    e.preventDefault();
    const { productId, newStock, type, notes } = adjustForm;
    if (!productId || newStock === '') return;

    try {
      const newStockVal = parseFloat(newStock);
      const product = queryOne('SELECT stock FROM products WHERE id = $id', { $id: productId });

      if (product) {
        const prevStock = product.stock;
        const qtyDiff = newStockVal - prevStock;
        const now = new Date().toISOString();
        const movementId = generateId();

        // Update product stock
        execute('UPDATE products SET stock = $newStock, updatedAt = $now WHERE id = $id', {
          $newStock: newStockVal,
          $id: productId,
          $now: now
        });

        // Insert stock movement
        execute(`
          INSERT INTO stock_movements (id, productId, type, quantity, previousStock, newStock, reference, notes, userId, createdAt)
          VALUES ($id, $productId, $type, $quantity, $prevStock, $newStock, $reference, $notes, '', $now)
        `, {
          $id: movementId,
          $productId: productId,
          $type: type,
          $quantity: Math.abs(qtyDiff),
          $prevStock: prevStock,
          $newStock: newStockVal,
          $reference: 'adjustment',
          $notes: notes.trim(),
          $now: now
        });

        setShowAdjustStockModal(false);
        setAdjustForm({ productId: '', newStock: '', type: 'adjustment', notes: '' });
        loadData();
      }
    } catch (err) {
      console.error('Adjust stock transaction failed:', err);
    }
  };

  const getMovementIcon = (type) => {
    switch (type) {
      case 'purchase':
        return <ArrowUpRight className="text-accent-success" size={18} />;
      case 'sale':
        return <ArrowDownRight className="text-accent-danger" size={18} />;
      case 'damage':
        return <ArrowDownRight className="text-accent-danger" size={18} />;
      case 'return':
        return <ArrowUpRight className="text-primary-accent" size={18} />;
      default:
        return <ArrowRightLeft className="text-secondary" size={18} />;
    }
  };

  const getMovementBadgeClass = (type) => {
    switch (type) {
      case 'purchase':
        return 'bg-accent-success/10 text-accent-success';
      case 'sale':
        return 'bg-accent-danger/10 text-accent-danger';
      case 'damage':
        return 'bg-accent-danger/10 text-accent-danger';
      case 'return':
        return 'bg-primary-accent/10 text-primary-accent';
      default:
        return 'bg-surface-alt text-secondary';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Inventory Control</h1>
          <p className="text-muted text-sm">Monitor stock movements, update stock levels, and review current inventory valuations.</p>
        </div>
        <div className="flex gap-3">
          <button className="btn btn-ghost" onClick={() => setShowAdjustStockModal(true)}>
            <SlidersHorizontal size={18} className="me-2" /> Adjust Stock
          </button>
          <button className="btn btn-primary" onClick={() => setShowAddStockModal(true)}>
            <Plus size={18} className="me-2" /> Add Stock
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          className={`px-6 py-3 font-semibold border-b-2 transition-all ${
            activeTab === 'movements' ? 'border-primary-accent text-primary-accent' : 'border-transparent text-muted hover:text-secondary'
          }`}
          onClick={() => setActiveTab('movements')}
        >
          <div className="flex items-center gap-2">
            <History size={16} /> Stock Movements
          </div>
        </button>
        <button
          className={`px-6 py-3 font-semibold border-b-2 transition-all relative ${
            activeTab === 'low-stock' ? 'border-primary-accent text-primary-accent' : 'border-transparent text-muted hover:text-secondary'
          }`}
          onClick={() => setActiveTab('low-stock')}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} /> Low Stock Alerts
            {lowStockProducts.length > 0 && (
              <span className="ms-1 px-1.5 py-0.5 text-xs bg-accent-danger text-white rounded-full leading-none">
                {lowStockProducts.length}
              </span>
            )}
          </div>
        </button>
        <button
          className={`px-6 py-3 font-semibold border-b-2 transition-all ${
            activeTab === 'valuation' ? 'border-primary-accent text-primary-accent' : 'border-transparent text-muted hover:text-secondary'
          }`}
          onClick={() => setActiveTab('valuation')}
        >
          <div className="flex items-center gap-2">
            <TrendingUp size={16} /> Stock Valuation
          </div>
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'movements' && (
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface text-muted text-sm">
                  <th className="p-4 font-medium">Type</th>
                  <th className="p-4 font-medium">Date</th>
                  <th className="p-4 font-medium">Product</th>
                  <th className="p-4 font-medium text-right">Quantity</th>
                  <th className="p-4 font-medium text-right">Prev. Stock</th>
                  <th className="p-4 font-medium text-right">New Stock</th>
                  <th className="p-4 font-medium">Reference</th>
                  <th className="p-4 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="p-8 text-center text-muted">
                      <History size={48} className="mx-auto mb-3 opacity-30" />
                      <p>No stock movements logged yet.</p>
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="border-b border-border hover:bg-surface-alt transition-colors text-sm">
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize inline-flex items-center gap-1.5 ${getMovementBadgeClass(m.type)}`}>
                          {getMovementIcon(m.type)}
                          {m.type}
                        </span>
                      </td>
                      <td className="p-4 text-muted font-mono">{formatDate(m.createdAt, 'datetime')}</td>
                      <td className="p-4 font-semibold">{m.productName}</td>
                      <td className="p-4 text-right font-bold">
                        <span className={['sale', 'damage'].includes(m.type) ? 'text-accent-danger' : 'text-accent-success'}>
                          {['sale', 'damage'].includes(m.type) ? '-' : '+'}{m.quantity}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono text-muted">{m.previousStock}</td>
                      <td className="p-4 text-right font-mono font-bold">{m.newStock}</td>
                      <td className="p-4 text-muted font-mono">{m.reference || '-'}</td>
                      <td className="p-4 text-muted text-xs max-w-xs truncate" title={m.notes}>{m.notes || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'low-stock' && (
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface text-muted text-sm">
                  <th className="p-4 font-medium">Product</th>
                  <th className="p-4 font-medium">Category</th>
                  <th className="p-4 font-medium text-right">Min Stock Threshold</th>
                  <th className="p-4 font-medium text-right">Current Stock</th>
                  <th className="p-4 font-medium text-center">Status</th>
                  <th className="p-4 font-medium text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {lowStockProducts.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-8 text-center text-muted">
                      <PackageCheck size={48} className="mx-auto mb-3 opacity-30 text-accent-success" />
                      <p className="text-accent-success font-semibold">All products have healthy stock levels!</p>
                    </td>
                  </tr>
                ) : (
                  lowStockProducts.map((p) => (
                    <tr key={p.id} className="border-b border-border hover:bg-surface-alt transition-colors">
                      <td className="p-4 font-semibold">{p.name}</td>
                      <td className="p-4 text-muted text-sm">{p.categoryName || 'Uncategorized'}</td>
                      <td className="p-4 text-right font-mono">{p.minStock}</td>
                      <td className="p-4 text-right font-mono text-accent-danger font-bold">{p.stock}</td>
                      <td className="p-4 text-center">
                        <span className="px-2 py-1 bg-accent-danger/10 text-accent-danger border border-accent-danger/25 rounded-md text-xs font-semibold">
                          {p.stock === 0 ? 'Out of Stock' : 'Low Stock'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button 
                          className="btn btn-ghost btn-sm text-primary-accent font-semibold"
                          onClick={() => {
                            setAddForm({ ...addForm, productId: p.id });
                            setShowAddStockModal(true);
                          }}
                        >
                          Quick Restock
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'valuation' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-surface p-6 rounded-xl border border-border">
              <p className="text-muted text-sm font-medium mb-1">Unique Items Count</p>
              <h3 className="text-3xl font-bold">{valuation.totalItems}</h3>
            </div>
            <div className="bg-surface p-6 rounded-xl border border-border">
              <p className="text-muted text-sm font-medium mb-1">Total Stock Quantity</p>
              <h3 className="text-3xl font-bold font-mono">{valuation.totalQty}</h3>
            </div>
            <div className="bg-surface p-6 rounded-xl border border-border">
              <p className="text-muted text-sm font-medium mb-1">Total Inventory Cost</p>
              <h3 className="text-3xl font-bold font-mono text-primary-accent">{formatCurrency(valuation.totalCost, true)}</h3>
            </div>
            <div className="bg-surface p-6 rounded-xl border border-border">
              <p className="text-muted text-sm font-medium mb-1">Potential Retail Value</p>
              <h3 className="text-3xl font-bold font-mono text-accent-success">{formatCurrency(valuation.totalRetail, true)}</h3>
            </div>
          </div>

          <div className="bg-surface p-6 rounded-xl border border-border max-w-md">
            <h4 className="text-lg font-bold mb-2">Estimated Margin Analysis</h4>
            <div className="space-y-3 mt-4 text-sm">
              <div className="flex justify-between border-b border-border pb-2">
                <span className="text-muted">Total Potential Sales:</span>
                <span className="font-bold">{formatCurrency(valuation.totalRetail, true)}</span>
              </div>
              <div className="flex justify-between border-b border-border pb-2">
                <span className="text-muted">Cost of Goods:</span>
                <span className="font-bold text-accent-danger">-{formatCurrency(valuation.totalCost, true)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-muted font-semibold">Potential Net Profit:</span>
                <span className="font-bold text-accent-success text-base">{formatCurrency(valuation.potentialProfit, true)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Stock Modal */}
      {showAddStockModal && (
        <div className="modal-overlay">
          <div className="modal modal-md">
            <div className="modal-header">
              <h2>Add Incoming Stock (Purchase)</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowAddStockModal(false)}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleAddStock}>
              <div className="modal-body space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Select Product *</label>
                  <select
                    className="input w-full"
                    required
                    value={addForm.productId}
                    onChange={(e) => setAddForm({ ...addForm, productId: e.target.value })}
                  >
                    <option value="">-- Choose Product --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Current: {p.stock})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Quantity to Add *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input w-full"
                    required
                    placeholder="Enter quantity"
                    value={addForm.quantity}
                    onChange={(e) => setAddForm({ ...addForm, quantity: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Invoice / Reference #</label>
                  <input
                    type="text"
                    className="input w-full"
                    placeholder="e.g. INV-98124"
                    value={addForm.reference}
                    onChange={(e) => setAddForm({ ...addForm, reference: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Notes</label>
                  <textarea
                    className="input w-full h-20"
                    placeholder="Optional purchase details..."
                    value={addForm.notes}
                    onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                  ></textarea>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddStockModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Record Purchase
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {showAdjustStockModal && (
        <div className="modal-overlay">
          <div className="modal modal-md">
            <div className="modal-header">
              <h2>Inventory Stock Correction / Audit</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowAdjustStockModal(false)}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleAdjustStock}>
              <div className="modal-body space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Select Product *</label>
                  <select
                    className="input w-full"
                    required
                    value={adjustForm.productId}
                    onChange={(e) => setAdjustForm({ ...adjustForm, productId: e.target.value })}
                  >
                    <option value="">-- Choose Product --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Current: {p.stock})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Correction Type *</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 font-medium cursor-pointer">
                      <input 
                        type="radio" 
                        name="adjustType" 
                        value="adjustment" 
                        checked={adjustForm.type === 'adjustment'} 
                        onChange={() => setAdjustForm({...adjustForm, type: 'adjustment'})}
                      />
                      Audit Adjustment (Count Correction)
                    </label>
                    <label className="flex items-center gap-2 font-medium cursor-pointer text-accent-danger">
                      <input 
                        type="radio" 
                        name="adjustType" 
                        value="damage" 
                        checked={adjustForm.type === 'damage'} 
                        onChange={() => setAdjustForm({...adjustForm, type: 'damage'})}
                      />
                      Damage / Loss Deduct
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">New Actual Stock Level *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input w-full"
                    required
                    placeholder="Enter correct total stock count"
                    value={adjustForm.newStock}
                    onChange={(e) => setAdjustForm({ ...adjustForm, newStock: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Correction Notes / Reason *</label>
                  <textarea
                    className="input w-full h-20"
                    required
                    placeholder="Provide a reason for the adjustment (e.g. Audit correction, expired item, broken container)..."
                    value={adjustForm.notes}
                    onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                  ></textarea>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAdjustStockModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryPage;
