import React, { useState, useEffect } from 'react';
import { execute, queryOne } from '../../db/database';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { printReceipt } from '../../utils/print';
import { Search, Printer, Eye, X, Calendar, RefreshCcw, AlertCircle } from 'lucide-react';

const SalesHistoryPage = () => {
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // Modals
  const [selectedSale, setSelectedSale] = useState(null);
  const [saleItems, setSaleItems] = useState([]);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const loadSales = () => {
    try {
      let query = `
        SELECT s.*, 'Owner' as cashierName,
               (SELECT COUNT(*) FROM sale_items WHERE saleId = s.id) as itemsCount
        FROM sales s
        WHERE 1 = 1
      `;
      let params = {};

      if (search.trim()) {
        query += ' AND (s.receiptNumber LIKE $search OR s.id LIKE $search)';
        params['$search'] = `%${search}%`;
      }

      if (startDate) {
        // Since dates are stored as ISO strings, we can query by start of the day
        query += ' AND s.createdAt >= $startDate';
        params['$startDate'] = `${startDate}T00:00:00.000Z`;
      }

      if (endDate) {
        // End of the day
        query += ' AND s.createdAt <= $endDate';
        params['$endDate'] = `${endDate}T23:59:59.999Z`;
      }

      query += ' ORDER BY s.createdAt DESC LIMIT 100';

      const data = execute(query, params);
      setSales(data);
    } catch (e) {
      console.error('Failed to load sales history:', e);
    }
  };

  useEffect(() => {
    loadSales();
  }, [search, startDate, endDate]);

  const handleViewDetails = (sale) => {
    try {
      const items = execute(`
        SELECT si.*, p.unitType 
        FROM sale_items si
        LEFT JOIN products p ON p.id = si.productId
        WHERE si.saleId = $saleId
      `, { $saleId: sale.id });
      
      setSaleItems(items);
      setSelectedSale(sale);
      setShowDetailModal(true);
    } catch (e) {
      console.error('Failed to load sale details:', e);
    }
  };

  const handleReprint = (sale, event) => {
    if (event) event.stopPropagation();
    try {
      // Get sale items
      const items = execute('SELECT * FROM sale_items WHERE saleId = $saleId', { $saleId: sale.id });
      
      // Get store settings
      const storeName = queryOne("SELECT value FROM settings WHERE key = 'storeName'")?.value || 'Store';
      const storePhone = queryOne("SELECT value FROM settings WHERE key = 'storePhone'")?.value || '';
      const storeAddress = queryOne("SELECT value FROM settings WHERE key = 'storeAddress'")?.value || '';

      printReceipt({
        receiptNumber: sale.receiptNumber,
        createdAt: sale.createdAt,
        cashierName: sale.cashierName,
        items: items.map(i => ({
          productName: i.productName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          total: i.total
        })),
        subtotal: sale.subtotal,
        discount: sale.discount,
        tax: sale.tax,
        total: sale.total,
        received: sale.received,
        change: sale.change,
        paymentMethod: sale.paymentMethod
      }, { name: storeName, phone: storePhone, address: storeAddress });
    } catch (e) {
      console.error('Reprint failed:', e);
    }
  };

  const handleReturnSale = (sale, event) => {
    if (event) event.stopPropagation();
    
    if (sale.status === 'returned') {
      alert('This sale has already been returned.');
      return;
    }

    const confirmReturn = confirm(
      `Are you sure you want to return sale #${sale.receiptNumber}?\n\nThis will refund the total amount of ${formatCurrency(sale.total, true)} and return all items back to inventory stock.`
    );

    if (!confirmReturn) return;

    try {
      const now = new Date().toISOString();
      
      // 1. Update sale status to returned
      execute("UPDATE sales SET status = 'returned' WHERE id = $id", { $id: sale.id });

      // 2. Fetch items in this sale to restore stock
      const items = execute('SELECT * FROM sale_items WHERE saleId = $saleId', { $saleId: sale.id });
      
      items.forEach(item => {
        const product = queryOne('SELECT stock FROM products WHERE id = $id', { $id: item.productId });
        if (product) {
          const prevStock = product.stock;
          const newStock = prevStock + item.quantity;

          // Update product stock
          execute('UPDATE products SET stock = $newStock, updatedAt = $now WHERE id = $id', {
            $newStock: newStock,
            $id: item.productId,
            $now: now
          });

          // Record stock movement (type 'return')
          execute(`
            INSERT INTO stock_movements (id, productId, type, quantity, previousStock, newStock, reference, notes, userId, createdAt)
            VALUES ($id, $productId, 'return', $quantity, $prevStock, $newStock, $reference, $notes, '', $now)
          `, {
            $id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2),
            $productId: item.productId,
            $quantity: item.quantity,
            $prevStock: prevStock,
            $newStock: newStock,
            $reference: sale.receiptNumber,
            $notes: `Returned from receipt #${sale.receiptNumber}`,
            $now: now
          });
        }
      });

      alert('Sale returned successfully! Inventory stock has been updated.');
      loadSales();
      if (showDetailModal && selectedSale?.id === sale.id) {
        setShowDetailModal(false);
      }
    } catch (e) {
      console.error('Failed to complete sale return process:', e);
      alert('Error returning sale: ' + e.message);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Sales History</h1>
          <p className="text-muted text-sm">Review transactions, reprint receipts, and process product returns.</p>
        </div>
      </div>

      {/* Toolbar / Filters */}
      <div className="bg-surface p-4 rounded-xl border border-border flex flex-col xl:flex-row gap-4 justify-between items-stretch">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
          <input
            type="text"
            className="input w-full ps-10"
            placeholder="Search by receipt number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-muted" />
            <input
              type="date"
              className="input py-1.5"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              title="Start Date"
            />
            <span className="text-muted text-sm">to</span>
            <input
              type="date"
              className="input py-1.5"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              title="End Date"
            />
          </div>
          
          {(search || startDate || endDate) && (
            <button className="btn btn-ghost text-accent-danger font-semibold" onClick={clearFilters}>
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Sales List */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface text-muted text-sm">
                <th className="p-4 font-medium">Receipt #</th>
                <th className="p-4 font-medium">Date & Time</th>
                <th className="p-4 font-medium">Cashier</th>
                <th className="p-4 font-medium text-center">Items</th>
                <th className="p-4 font-medium text-right">Total</th>
                <th className="p-4 font-medium text-center">Method</th>
                <th className="p-4 font-medium text-center">Status</th>
                <th className="p-4 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sales.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-muted">
                    <AlertCircle size={48} className="mx-auto mb-3 opacity-30" />
                    <p>No sales matches found.</p>
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-border hover:bg-surface-alt transition-colors text-sm cursor-pointer" onClick={() => handleViewDetails(sale)}>
                    <td className="p-4 font-mono font-bold">#{sale.receiptNumber}</td>
                    <td className="p-4 text-muted font-mono">{formatDate(sale.createdAt, 'datetime')}</td>
                    <td className="p-4">{sale.cashierName}</td>
                    <td className="p-4 text-center font-mono">{sale.itemsCount}</td>
                    <td className="p-4 text-right font-mono font-bold text-primary-accent">{formatCurrency(sale.total, true)}</td>
                    <td className="p-4 text-center">
                      <span className="px-2 py-0.5 bg-surface border border-border rounded text-xs uppercase font-medium">
                        {sale.paymentMethod}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                        sale.status === 'returned' 
                          ? 'bg-accent-danger/10 text-accent-danger border border-accent-danger/20' 
                          : 'bg-accent-success/10 text-accent-success border border-accent-success/20'
                      }`}>
                        {sale.status || 'completed'}
                      </span>
                    </td>
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-center items-center gap-2">
                        <button
                          className="btn btn-ghost btn-sm btn-icon text-secondary"
                          onClick={() => handleViewDetails(sale)}
                          title="View Detail"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          className="btn btn-ghost btn-sm btn-icon text-secondary"
                          onClick={(e) => handleReprint(sale, e)}
                          title="Reprint Receipt"
                        >
                          <Printer size={16} />
                        </button>
                        {sale.status !== 'returned' && (
                          <button
                            className="btn btn-ghost btn-sm btn-icon text-accent-danger"
                            onClick={(e) => handleReturnSale(sale, e)}
                            title="Process Return/Refund"
                          >
                            <RefreshCcw size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sale Detail Modal */}
      {showDetailModal && selectedSale && (
        <div className="modal-overlay">
          <div className="modal modal-md">
            <div className="modal-header">
              <div>
                <h2 className="text-xl font-bold">Transaction Details</h2>
                <span className="text-sm font-mono text-muted">Receipt #{selectedSale.receiptNumber}</span>
              </div>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowDetailModal(false)}>
                <X size={24} />
              </button>
            </div>
            
            <div className="modal-body space-y-6">
              {/* Meta information */}
              <div className="grid grid-cols-2 gap-4 text-sm bg-surface-alt p-4 rounded-xl border border-border">
                <div>
                  <span className="text-muted block text-xs">Date & Time</span>
                  <span className="font-semibold">{formatDate(selectedSale.createdAt, 'datetime')}</span>
                </div>
                <div>
                  <span className="text-muted block text-xs">Cashier Name</span>
                  <span className="font-semibold">{selectedSale.cashierName}</span>
                </div>
                <div>
                  <span className="text-muted block text-xs">Payment Method</span>
                  <span className="font-semibold uppercase">{selectedSale.paymentMethod}</span>
                </div>
                <div>
                  <span className="text-muted block text-xs">Sale Status</span>
                  <span className={`font-semibold capitalize ${selectedSale.status === 'returned' ? 'text-accent-danger' : 'text-accent-success'}`}>
                    {selectedSale.status || 'completed'}
                  </span>
                </div>
              </div>

              {/* Items Table */}
              <div>
                <h3 className="font-bold text-sm mb-3">Item Breakdown</h3>
                <div className="border border-border rounded-xl overflow-hidden text-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-alt text-muted text-xs border-b border-border">
                        <th className="p-3 font-medium">Product</th>
                        <th className="p-3 text-center font-medium">Qty</th>
                        <th className="p-3 text-right font-medium">Unit Price</th>
                        <th className="p-3 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saleItems.map((item) => (
                        <tr key={item.id} className="border-b border-border last:border-0 hover:bg-surface-alt transition-colors">
                          <td className="p-3 font-medium">{item.productName}</td>
                          <td className="p-3 text-center font-mono">{item.quantity}</td>
                          <td className="p-3 text-right font-mono">{formatCurrency(item.unitPrice, false)}</td>
                          <td className="p-3 text-right font-mono font-bold text-primary-accent">{formatCurrency(item.total, false)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial calculations */}
              <div className="space-y-2 border-t border-border pt-4 text-sm max-w-xs ms-auto">
                <div className="flex justify-between">
                  <span className="text-muted">Subtotal:</span>
                  <span className="font-mono font-semibold">{formatCurrency(selectedSale.subtotal, true)}</span>
                </div>
                {selectedSale.discount > 0 && (
                  <div className="flex justify-between text-accent-danger">
                    <span>Discount:</span>
                    <span className="font-mono font-semibold">-{formatCurrency(selectedSale.discount, true)}</span>
                  </div>
                )}
                {selectedSale.tax > 0 && (
                  <div className="flex justify-between">
                    <span>Tax:</span>
                    <span className="font-mono font-semibold">{formatCurrency(selectedSale.tax, true)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                  <span>Grand Total:</span>
                  <span className="font-mono text-primary-accent">{formatCurrency(selectedSale.total, true)}</span>
                </div>
                <div className="flex justify-between pt-1 text-xs text-muted">
                  <span>Paid:</span>
                  <span className="font-mono">{formatCurrency(selectedSale.received, true)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted">
                  <span>Change Given:</span>
                  <span className="font-mono">{formatCurrency(selectedSale.change, true)}</span>
                </div>
              </div>
            </div>
            
            <div className="modal-footer justify-between">
              {selectedSale.status !== 'returned' ? (
                <button 
                  className="btn btn-ghost text-accent-danger font-semibold"
                  onClick={(e) => handleReturnSale(selectedSale, e)}
                >
                  <RefreshCcw size={16} className="me-2" /> Refund & Restock
                </button>
              ) : (
                <span className="text-accent-danger font-bold text-sm flex items-center gap-1.5 bg-accent-danger/10 px-3 py-1.5 rounded-lg border border-accent-danger/20">
                  <AlertCircle size={16} /> Fully Refunded
                </span>
              )}
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost" onClick={() => setShowDetailModal(false)}>
                  Close
                </button>
                <button type="button" className="btn btn-primary" onClick={(e) => handleReprint(selectedSale, e)}>
                  <Printer size={16} className="me-2" /> Reprint Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesHistoryPage;
