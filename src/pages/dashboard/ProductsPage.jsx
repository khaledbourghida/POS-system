import React, { useState, useEffect } from 'react';
import { execute, queryOne } from '../../db/database';
import { formatCurrency, generateId } from '../../utils/formatters';
import { Search, Plus, Edit, Trash2, Package, X, Tag } from 'lucide-react';

const emptyForm = {
  name: '', categoryId: '', costPrice: '', sellingPrice: '',
  stock: '0', minStock: '5', taxRate: '0', unitType: 'piece', barcode: ''
};

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showProductModal, setShowProductModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [catForm, setCatForm] = useState({ name: '', color: '#3498db' });
  const [showImportModal, setShowImportModal] = useState(false);

  const loadProducts = () => {
    try {
      let query = `
        SELECT p.*, c.name as categoryName, 
               (SELECT GROUP_CONCAT(b.barcode) FROM barcodes b WHERE b.productId = p.id) as barcodeList
        FROM products p
        LEFT JOIN categories c ON p.categoryId = c.id
        WHERE p.isActive = 1
      `;
      const params = {};
      
      if (search) {
        query += ` AND p.name LIKE $q`;
        params.$q = `%${search}%`;
      }
      if (categoryFilter) {
        query += ` AND p.categoryId = $catId`;
        params.$catId = categoryFilter;
      }
      query += ` ORDER BY p.name ASC`;
      
      setProducts(execute(query, params));
    } catch (e) { console.error(e); }
  };

  const loadCategories = () => {
    try {
      setCategories(execute('SELECT * FROM categories ORDER BY sortOrder ASC'));
    } catch (e) { console.error(e); }
  };

  useEffect(() => { loadProducts(); loadCategories(); }, [search, categoryFilter]);

  const openAdd = () => {
    setEditingProduct(null);
    setForm({ ...emptyForm });
    setShowProductModal(true);
  };

  const openEdit = (product) => {
    setEditingProduct(product);
    const bc = queryOne('SELECT barcode FROM barcodes WHERE productId = $id', { $id: product.id });
    setForm({
      name: product.name,
      categoryId: product.categoryId || '',
      costPrice: product.costPrice.toString(),
      sellingPrice: product.sellingPrice.toString(),
      stock: product.stock.toString(),
      minStock: product.minStock.toString(),
      taxRate: product.taxRate.toString(),
      unitType: product.unitType || 'piece',
      barcode: bc?.barcode || ''
    });
    setShowProductModal(true);
  };

  const handleSaveProduct = () => {
    const now = new Date().toISOString();
    
    if (!form.name || !form.sellingPrice) return;

    if (editingProduct) {
      execute(`UPDATE products SET 
        name=$name, categoryId=$categoryId, costPrice=$costPrice, sellingPrice=$sellingPrice,
        stock=$stock, minStock=$minStock, taxRate=$taxRate, unitType=$unitType, updatedAt=$now
        WHERE id = $id`, {
        $id: editingProduct.id,
        $name: form.name,
        $categoryId: form.categoryId || null,
        $costPrice: parseFloat(form.costPrice) || 0,
        $sellingPrice: parseFloat(form.sellingPrice) || 0,
        $stock: parseFloat(form.stock) || 0,
        $minStock: parseFloat(form.minStock) || 0,
        $taxRate: parseFloat(form.taxRate) || 0,
        $unitType: form.unitType,
        $now: now
      });

      // Update barcode
      if (form.barcode) {
        const existingBc = queryOne('SELECT id FROM barcodes WHERE productId = $id', { $id: editingProduct.id });
        if (existingBc) {
          execute('UPDATE barcodes SET barcode = $barcode WHERE id = $id', { $id: existingBc.id, $barcode: form.barcode });
        } else {
          execute('INSERT INTO barcodes (id, barcode, productId, multiplier) VALUES ($id, $barcode, $productId, 1)', {
            $id: generateId(), $barcode: form.barcode, $productId: editingProduct.id
          });
        }
      }
    } else {
      const productId = generateId();
      execute(`INSERT INTO products 
        (id, name, categoryId, costPrice, sellingPrice, stock, minStock, unitType, isWeighted, taxRate, isActive, createdAt, updatedAt)
        VALUES ($id, $name, $categoryId, $costPrice, $sellingPrice, $stock, $minStock, $unitType, 0, $taxRate, 1, $now, $now)`, {
        $id: productId,
        $name: form.name,
        $categoryId: form.categoryId || null,
        $costPrice: parseFloat(form.costPrice) || 0,
        $sellingPrice: parseFloat(form.sellingPrice) || 0,
        $stock: parseFloat(form.stock) || 0,
        $minStock: parseFloat(form.minStock) || 0,
        $taxRate: parseFloat(form.taxRate) || 0,
        $unitType: form.unitType,
        $now: now
      });

      if (form.barcode) {
        execute('INSERT INTO barcodes (id, barcode, productId, multiplier) VALUES ($id, $barcode, $productId, 1)', {
          $id: generateId(), $barcode: form.barcode, $productId: productId
        });
      }

      // Initial stock movement
      if (parseFloat(form.stock) > 0) {
        execute(`INSERT INTO stock_movements (id, productId, type, quantity, previousStock, newStock, userId, createdAt)
          VALUES ($id, $productId, 'initial', $qty, 0, $qty, '', $now)`, {
          $id: generateId(), $productId: productId, $qty: parseFloat(form.stock), $now: now
        });
      }
    }

    setShowProductModal(false);
    loadProducts();
  };

  const handleDelete = (id) => {
    if (confirm('Are you sure you want to delete this product?')) {
      execute('UPDATE products SET isActive = 0, updatedAt = $now WHERE id = $id', {
        $id: id, $now: new Date().toISOString()
      });
      loadProducts();
    }
  };

  const handleSaveCategory = () => {
    if (!catForm.name) return;
    const maxSort = queryOne('SELECT MAX(sortOrder) as mx FROM categories');
    execute('INSERT INTO categories (id, name, color, sortOrder) VALUES ($id, $name, $color, $order)', {
      $id: generateId(), $name: catForm.name, $color: catForm.color, $order: (maxSort?.mx || 0) + 1
    });
    setCatForm({ name: '', color: '#3498db' });
    setShowCategoryModal(false);
    loadCategories();
  };

  const parseCSVRow = (text) => {
    const result = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(field.trim());
        field = '';
      } else {
        field += char;
      }
    }
    result.push(field.trim());
    return result;
  };

  const handleImportCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        const lines = text.split(/\r?\n/);
        if (lines.length < 2) {
          alert('The CSV file is empty or does not contain a header line.');
          return;
        }

        // Parse headers
        const rawHeaders = parseCSVRow(lines[0]);
        const headers = rawHeaders.map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, ''));

        // Header mappings
        const nameIdx = headers.findIndex(h => h.includes('name') || h.includes('product') || h.includes('designation') || h.includes('item'));
        const barcodeIdx = headers.findIndex(h => h.includes('barcode') || h.includes('code') || h.includes('upc') || h.includes('ean'));
        const costIdx = headers.findIndex(h => h.includes('cost') || h.includes('pricecost') || h.includes('purchase'));
        const sellIdx = headers.findIndex(h => h.includes('selling') || h.includes('price') || h.includes('rate') || h.includes('sell'));
        const stockIdx = headers.findIndex(h => h.includes('stock') || h.includes('qty') || h.includes('quantity') || h.includes('count'));
        const categoryIdx = headers.findIndex(h => h.includes('category') || h.includes('cat') || h.includes('dept') || h.includes('department'));
        const minStockIdx = headers.findIndex(h => h.includes('min') || h.includes('minimum') || h.includes('alert'));
        const unitIdx = headers.findIndex(h => h.includes('unit') || h.includes('type') || h.includes('measure'));

        if (nameIdx === -1) {
          alert('Could not find a "Product Name" column in your CSV. Please ensure your CSV has a column header named "Name", "Product", or similar.');
          return;
        }

        // Load existing database data to check for duplicates and categories
        const dbCategories = execute('SELECT id, name FROM categories');
        const categoryMap = {};
        dbCategories.forEach(c => {
          categoryMap[c.name.toLowerCase().trim()] = c.id;
        });

        const dbBarcodes = execute('SELECT barcode FROM barcodes');
        const existingBarcodes = new Set(dbBarcodes.map(b => b.barcode.trim()));

        const parsedProducts = [];
        const skippedLogs = [];
        let nextCategorySort = dbCategories.length + 1;

        // Transaction queries list
        const queries = [];

        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue;
          const row = parseCSVRow(lines[i]);
          if (row.length === 0 || !row[nameIdx]) continue;

          const rawName = row[nameIdx];
          const rawBarcode = barcodeIdx !== -1 ? row[barcodeIdx]?.trim() : '';
          const rawCost = costIdx !== -1 ? parseFloat(row[costIdx]) : 0;
          const rawSell = sellIdx !== -1 ? parseFloat(row[sellIdx]) : 0;
          const rawStock = stockIdx !== -1 ? parseFloat(row[stockIdx]) : 0;
          const rawCategory = categoryIdx !== -1 ? row[categoryIdx]?.trim() : 'General';
          const rawMinStock = minStockIdx !== -1 ? parseFloat(row[minStockIdx]) : 5;
          const rawUnit = unitIdx !== -1 ? row[unitIdx]?.toLowerCase().trim() : 'piece';

          // Duplication check
          if (rawBarcode && existingBarcodes.has(rawBarcode)) {
            skippedLogs.push(`Skipped duplicate barcode "${rawBarcode}" for "${rawName}"`);
            continue;
          }

          // Ensure category exists
          let catId = categoryMap[rawCategory.toLowerCase().trim()];
          if (!catId && rawCategory) {
            catId = generateId();
            const catColor = '#3498db'; // Default blue color
            queries.push({
              query: 'INSERT INTO categories (id, name, color, sortOrder) VALUES ($id, $name, $color, $sortOrder)',
              params: {
                $id: catId,
                $name: rawCategory,
                $color: catColor,
                $sortOrder: nextCategorySort++
              }
            });
            categoryMap[rawCategory.toLowerCase().trim()] = catId;
          }

          const productId = generateId();
          const now = new Date().toISOString();

          // 1. Insert product query
          queries.push({
            query: `INSERT INTO products 
              (id, name, categoryId, costPrice, sellingPrice, stock, minStock, unitType, isWeighted, taxRate, isActive, createdAt, updatedAt)
              VALUES ($id, $name, $categoryId, $costPrice, $sellingPrice, $stock, $minStock, $unitType, 0, 0, 1, $now, $now)`,
            params: {
              $id: productId,
              $name: rawName,
              $categoryId: catId || null,
              $costPrice: isNaN(rawCost) ? 0 : rawCost,
              $sellingPrice: isNaN(rawSell) ? 0 : rawSell,
              $stock: isNaN(rawStock) ? 0 : rawStock,
              $minStock: isNaN(rawMinStock) ? 5 : rawMinStock,
              $unitType: rawUnit === 'kg' || rawUnit === 'kilogram' ? 'kg' : 'piece',
              $now: now
            }
          });

          // 2. Insert barcode query if available
          if (rawBarcode) {
            queries.push({
              query: 'INSERT INTO barcodes (id, barcode, productId, multiplier) VALUES ($id, $barcode, $productId, 1)',
              params: {
                $id: generateId(),
                $barcode: rawBarcode,
                $productId: productId
              }
            });
            existingBarcodes.add(rawBarcode); // Add to set to prevent double imports within the same CSV
          }

          // 3. Insert stock movement query if initial stock is > 0
          if (rawStock > 0) {
            queries.push({
              query: `INSERT INTO stock_movements (id, productId, type, quantity, previousStock, newStock, userId, createdAt)
                VALUES ($id, $productId, 'initial', $qty, 0, $qty, '', $now)`,
              params: {
                $id: generateId(),
                $productId: productId,
                $qty: rawStock,
                $now: now
              }
            });
          }

          parsedProducts.push({ name: rawName, barcode: rawBarcode, cost: rawCost, sell: rawSell, category: rawCategory, stock: rawStock });
        }

        if (queries.length === 0) {
          alert('No new products to import.');
          return;
        }

        // Execute all inserts inside a single database transaction
        if (window.api && window.api.dbTransactionSync) {
          window.api.dbTransactionSync(queries);
        } else {
          // Fallback for browser WASM mode: run sequentially
          queries.forEach(q => execute(q.query, q.params));
        }

        alert(`Import completed successfully!\n- Imported ${parsedProducts.length} products.\n- Skipped ${skippedLogs.length} duplicate/invalid entries.`);
        setShowImportModal(false);
        loadProducts();
        loadCategories();
      } catch (err) {
        console.error('Import execution failed:', err);
        alert('An error occurred during import: ' + err.message);
      }
    };

    reader.readAsText(file);
  };

  const updateField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>Products</h1>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-ghost" onClick={() => setShowImportModal(true)}>
            <Package size={18} /> Import CSV
          </button>
          <button className="btn btn-ghost" onClick={() => setShowCategoryModal(true)}>
            <Tag size={18} /> Add Category
          </button>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={20} /> Add Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <Search style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} size={20} />
          <input type="text" placeholder="Search products..." className="input" style={{ width: '100%', paddingLeft: '2.5rem' }}
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input" style={{ width: '12rem' }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* Products Table */}
      <div style={{ background: 'var(--color-surface)', borderRadius: '0.75rem', border: '1px solid var(--color-border)', overflow: 'hidden' }}>
        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              <th style={{ padding: '1rem', fontWeight: '500' }}>Name</th>
              <th style={{ padding: '1rem', fontWeight: '500' }}>Category</th>
              <th style={{ padding: '1rem', fontWeight: '500' }}>Barcode</th>
              <th style={{ padding: '1rem', fontWeight: '500', textAlign: 'right' }}>Cost</th>
              <th style={{ padding: '1rem', fontWeight: '500', textAlign: 'right' }}>Price</th>
              <th style={{ padding: '1rem', fontWeight: '500', textAlign: 'right' }}>Stock</th>
              <th style={{ padding: '1rem', fontWeight: '500', textAlign: 'right' }}>Tax %</th>
              <th style={{ padding: '1rem', fontWeight: '500', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr><td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <Package size={48} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
                <p>No products found. Click "Add Product" to get started.</p>
              </td></tr>
            ) : products.map(p => (
              <tr key={p.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                <td style={{ padding: '1rem', fontWeight: '500' }}>{p.name}</td>
                <td style={{ padding: '1rem' }}>
                  <span style={{ padding: '0.25rem 0.5rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.25rem', fontSize: '0.75rem' }}>
                    {p.categoryName || 'None'}
                  </span>
                </td>
                <td style={{ padding: '1rem', fontFamily: 'monospace', fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>{p.barcodeList || '-'}</td>
                <td style={{ padding: '1rem', textAlign: 'right', color: 'var(--color-text-muted)' }}>{formatCurrency(p.costPrice, true)}</td>
                <td style={{ padding: '1rem', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(p.sellingPrice, true)}</td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <span style={{ fontWeight: 'bold', color: p.stock <= p.minStock ? 'var(--color-accent-danger)' : 'var(--color-accent-success)' }}>
                    {p.stock}
                  </span>
                </td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>{p.taxRate}%</td>
                <td style={{ padding: '1rem', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
                    <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(p)}><Edit size={16} /></button>
                    <button className="btn btn-ghost btn-sm btn-icon" style={{ color: 'var(--color-accent-danger)' }} onClick={() => handleDelete(p.id)}><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Modal */}
      {showProductModal && (
        <div className="modal-overlay">
          <div className="modal modal-md">
            <div className="modal-header">
              <h2>{editingProduct ? 'Edit Product' : 'Add Product'}</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowProductModal(false)}><X size={24} /></button>
            </div>
            <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Product Name *</label>
                <input className="input" style={{ width: '100%' }} value={form.name} onChange={e => updateField('name', e.target.value)} placeholder="e.g. Coca Cola 1L" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Category</label>
                <select className="input" style={{ width: '100%' }} value={form.categoryId} onChange={e => updateField('categoryId', e.target.value)}>
                  <option value="">No Category</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Barcode</label>
                <input className="input" style={{ width: '100%' }} value={form.barcode} onChange={e => updateField('barcode', e.target.value)} placeholder="Scan or type barcode" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Cost Price *</label>
                <input className="input" style={{ width: '100%' }} type="number" value={form.costPrice} onChange={e => updateField('costPrice', e.target.value)} placeholder="0" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Selling Price *</label>
                <input className="input" style={{ width: '100%' }} type="number" value={form.sellingPrice} onChange={e => updateField('sellingPrice', e.target.value)} placeholder="0" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Current Stock</label>
                <input className="input" style={{ width: '100%' }} type="number" value={form.stock} onChange={e => updateField('stock', e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Min Stock Alert</label>
                <input className="input" style={{ width: '100%' }} type="number" value={form.minStock} onChange={e => updateField('minStock', e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Tax Rate %</label>
                <input className="input" style={{ width: '100%' }} type="number" value={form.taxRate} onChange={e => updateField('taxRate', e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Unit Type</label>
                <select className="input" style={{ width: '100%' }} value={form.unitType} onChange={e => updateField('unitType', e.target.value)}>
                  <option value="piece">Piece</option>
                  <option value="kg">Kilogram</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowProductModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveProduct}>
                {editingProduct ? 'Update Product' : 'Add Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="modal-overlay">
          <div className="modal modal-sm">
            <div className="modal-header">
              <h2>Add Category</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowCategoryModal(false)}><X size={24} /></button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Category Name</label>
                <input className="input" style={{ width: '100%' }} value={catForm.name} onChange={e => setCatForm(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g. Drinks" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.25rem' }}>Color</label>
                <input type="color" style={{ width: '100%', height: '2.5rem', border: 'none', cursor: 'pointer' }} value={catForm.color} onChange={e => setCatForm(prev => ({ ...prev, color: e.target.value }))} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCategoryModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveCategory}>Save Category</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="modal-overlay">
          <div className="modal modal-sm">
            <div className="modal-header">
              <h2>Import Product Catalog</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowImportModal(false)}><X size={24} /></button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center', padding: '2rem 1.5rem' }}>
              <Package size={48} style={{ margin: '0 auto 1rem', color: 'var(--color-accent-primary)', opacity: 0.8 }} />
              <h3 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '0.5rem' }}>Select CSV File</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '1.5rem', lineHeight: '1.4' }}>
                Upload a CSV file containing columns for: <strong>Name</strong> (required), <strong>Barcode</strong>, <strong>Selling Price</strong>, <strong>Cost Price</strong>, <strong>Stock</strong>, and <strong>Category</strong>.
              </p>
              
              <label className="btn btn-primary" style={{ display: 'inline-block', cursor: 'pointer', margin: '0 auto' }}>
                Choose File
                <input 
                  type="file" 
                  accept=".csv" 
                  style={{ display: 'none' }} 
                  onChange={handleImportCSV} 
                />
              </label>

              <div style={{ marginTop: '1.5rem', textAlign: 'left', background: 'var(--color-surface-hover)', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.75rem', border: '1px solid var(--color-border)' }}>
                <strong style={{ display: 'block', marginBottom: '0.25rem' }}>Sample CSV Format:</strong>
                <code style={{ display: 'block', color: 'var(--color-text-muted)', whiteSpace: 'pre', overflowX: 'auto', fontFamily: 'monospace' }}>
                  Name,Barcode,Cost Price,Selling Price,Stock,Category<br />
                  Coca Cola 1L,11111111,80,100,50,Drinks<br />
                  Milk 1L,44444444,90,120,20,Dairy
                </code>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => setShowImportModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductsPage;
