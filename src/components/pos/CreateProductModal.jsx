import React, { useState, useEffect } from 'react';
import useUIStore from '../../stores/useUIStore';
import useCartStore from '../../stores/useCartStore';
import { execute, queryOne } from '../../db/database';
import { generateId } from '../../utils/formatters';
import sounds from '../../utils/sound';
import { X } from 'lucide-react';

const CreateProductModal = () => {
  const { isCreateProductModalOpen, setCreateProductModalOpen, unknownBarcode } = useUIStore();
  const { addItem } = useCartStore();
  
  const [name, setName] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  
  useEffect(() => {
    if (isCreateProductModalOpen) {
      setName('');
      setSellingPrice('');
    }
  }, [isCreateProductModalOpen]);

  if (!isCreateProductModalOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !sellingPrice) return;

    try {
      const productId = generateId();
      const barcodeId = generateId();
      const now = new Date().toISOString();
      const price = parseFloat(sellingPrice);

      // Insert product with stock 1000 so it won't trigger out of stock warnings instantly
      execute(`
        INSERT INTO products 
        (id, name, categoryId, costPrice, sellingPrice, stock, minStock, unitType, isWeighted, taxRate, isActive, createdAt, updatedAt)
        VALUES ($id, $name, NULL, 0, $sellingPrice, 1000, 0, 'piece', 0, 0, 1, $now, $now)
      `, {
        $id: productId,
        $name: name.trim(),
        $sellingPrice: price,
        $now: now
      });

      // Insert barcode
      execute(`
        INSERT INTO barcodes (id, barcode, productId, label, multiplier)
        VALUES ($id, $barcode, $productId, 'Default', 1)
      `, {
        $id: barcodeId,
        $barcode: unknownBarcode,
        $productId: productId
      });

      // Fetch newly created product
      const newProduct = queryOne('SELECT * FROM products WHERE id = $id', { $id: productId });
      
      if (newProduct) {
        sounds.success();
        addItem(newProduct, 1);
        setCreateProductModalOpen(false, '');
      }
    } catch (err) {
      console.error('Failed to create product:', err);
      sounds.error();
      alert('Error creating product');
    }
  };

  const handleCancel = () => {
    setCreateProductModalOpen(false, '');
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }}>
      <div className="modal modal-sm" style={{ animation: 'slideUp 200ms ease' }}>
        <div className="modal-header">
          <h2>New Product</h2>
          <button className="btn btn-ghost btn-icon" onClick={handleCancel}>
            <X size={24} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="modal-body space-y-4">
            <p className="text-sm text-muted">Barcode <strong>{unknownBarcode}</strong> not found. You can quickly add it now to continue the sale.</p>
            
            <div>
              <label className="block text-sm font-medium mb-1">Product Name *</label>
              <input
                type="text"
                className="input w-full"
                required
                autoFocus
                placeholder="Enter product name..."
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Selling Price *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input w-full"
                required
                placeholder="0.00"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
              />
            </div>
          </div>
          
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={handleCancel}>
              Skip / Cancel (ESC)
            </button>
            <button type="submit" className="btn btn-primary">
              Create & Add to Cart
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateProductModal;
