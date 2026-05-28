import React, { useEffect, useState } from 'react';
import useCartStore from '../../stores/useCartStore';
import { useTranslation } from '../../i18n';
import { formatCurrency } from '../../utils/formatters';
import { execute } from '../../db/database';
import useUIStore from '../../stores/useUIStore';

const CheckoutPanel = ({ onQuickProductScan }) => {
  const { subtotal, discount, taxTotal, total, items, discountType, clearCart, dailyTotal } = useCartStore();
  const { t } = useTranslation();
  const [quickProducts, setQuickProducts] = useState([]);
  
  // Load quick/favorite products that don't have barcodes (e.g. Bread)
  useEffect(() => {
    try {
      const favs = execute(`
        SELECT p.* FROM products p 
        JOIN favorites f ON p.id = f.productId 
        ORDER BY f.sortOrder ASC 
        LIMIT 12
      `);
      setQuickProducts(favs);
    } catch (e) {
      console.error('Failed to load favorites', e);
    }
  }, []);

  return (
    <div className="checkout-panel">
      <div className="checkout-totals">
        <div className="checkout-row">
          <span className="label">{t('subtotal')}</span>
          <span className="value">{formatCurrency(total, true)}</span>
        </div>
        
        {discount > 0 && (
          <div className="checkout-row discount">
            <span className="label">
              {t('discount')} {discountType === 'percentage' ? `(${discount}%)` : ''}
            </span>
            <span className="value">
              -{formatCurrency(discountType === 'percentage' ? (subtotal * discount / 100) : discount, true)}
            </span>
          </div>
        )}
        
        {taxTotal > 0 && (
          <div className="checkout-row tax">
            <span className="label">{t('tax')}</span>
            <span className="value">{formatCurrency(taxTotal, true)}</span>
          </div>
        )}
        
        <hr className="checkout-divider" />
        
        <div className="checkout-total-row">
          <span className="label">{t('grand_total')}</span>
          <span className="value">
            {formatCurrency(dailyTotal + total, true)}
          </span>
        </div>
        
        <div className="checkout-items-count">
          {t('items_count', { count: items.length })}
        </div>
        
        {items.length > 0 && (
          <button 
            type="button"
            className="btn btn-ghost text-accent-danger w-full justify-center mt-3 border border-accent-danger/20 hover:bg-accent-danger/10" 
            onClick={() => {
              if (confirm('Voulez-vous vider le panier ?')) {
                clearCart();
              }
            }}
          >
            Vider le panier (ESC)
          </button>
        )}
      </div>
      
      <div className="quick-products">
        <div className="quick-products-title">Quick Items</div>
        <div className="quick-products-grid">
          {quickProducts.map(p => (
            <button 
              key={p.id} 
              className="quick-product-btn"
              onClick={() => onQuickProductScan(p)}
            >
              <span className="truncate w-full">{p.name}</span>
              <span className="price">{formatCurrency(p.sellingPrice, true)}</span>
            </button>
          ))}
          {quickProducts.length === 0 && (
            <div className="text-center text-muted text-sm col-span-3 py-4">
              Pin items to favorites in Management to show them here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CheckoutPanel;
