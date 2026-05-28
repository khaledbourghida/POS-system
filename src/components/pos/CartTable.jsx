import React, { useEffect, useRef } from 'react';
import useCartStore from '../../stores/useCartStore';
import { useTranslation } from '../../i18n';
import { formatCurrency } from '../../utils/formatters';
import { Trash2, ShoppingCart } from 'lucide-react';

const CartTable = ({ selectedIndex, setSelectedIndex }) => {
  const { items, removeItem } = useCartStore();
  const { t } = useTranslation();
  const listRef = useRef(null);

  // Auto-scroll to selected item
  useEffect(() => {
    if (selectedIndex >= 0 && listRef.current) {
      const selectedEl = listRef.current.children[selectedIndex];
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  // If a new item is added, it becomes selected
  useEffect(() => {
    if (items.length > 0 && selectedIndex === -1) {
      setSelectedIndex(items.length - 1);
    }
  }, [items.length, selectedIndex, setSelectedIndex]);

  if (items.length === 0) {
    return (
      <div className="cart-empty flex-1">
        <ShoppingCart size={64} />
        <p>{t('cart_empty')}</p>
        <p className="text-sm text-muted">{t('cart_empty_hint')}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="cart-header">
        <div>#</div>
        <div className="text-center">{t('qty')}</div>
        <div>{t('product')}</div>
        <div className="text-end">{t('unit_price')}</div>
        <div className="text-end">{t('item_total')}</div>
        <div></div>
      </div>
      
      <div className="cart-items" ref={listRef}>
        {items.map((item, index) => (
          <div 
            key={item.id} 
            className={`cart-item ${index === selectedIndex ? 'selected' : ''}`}
            onClick={() => setSelectedIndex(index)}
          >
            <div className="item-index">{index + 1}</div>
            <div className="item-qty">
              {item.quantity % 1 === 0 ? item.quantity : item.quantity.toFixed(3)}
            </div>
            <div className="item-name truncate" title={item.productName}>
              {item.productName}
              {item.discount > 0 && (
                <span className="badge badge-success ms-2 text-xs">
                  -{item.discount}%
                </span>
              )}
            </div>
            <div className="item-price">{formatCurrency(item.unitPrice, false)}</div>
            <div className="item-total">{formatCurrency(item.total, true)}</div>
            <div>
              <button 
                className="item-delete"
                onClick={(e) => {
                  e.stopPropagation();
                  removeItem(index);
                  if (selectedIndex >= index && selectedIndex > 0) {
                    setSelectedIndex(selectedIndex - 1);
                  }
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CartTable;
