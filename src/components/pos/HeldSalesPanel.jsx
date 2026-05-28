import React, { useEffect } from 'react';
import useHeldSalesStore from '../../stores/useHeldSalesStore';
import useCartStore from '../../stores/useCartStore';
import useUIStore from '../../stores/useUIStore';
import { useTranslation } from '../../i18n';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Clock, X } from 'lucide-react';

const HeldSalesPanel = () => {
  const { heldSales, loadHeldSales, removeHeldSale } = useHeldSalesStore();
  const { loadCart } = useCartStore();
  const { isHeldSalesPanelOpen, setHeldSalesPanelOpen } = useUIStore();
  const { t } = useTranslation();

  useEffect(() => {
    if (isHeldSalesPanelOpen) {
      loadHeldSales();
    }
  }, [isHeldSalesPanelOpen, loadHeldSales]);

  useEffect(() => {
    if (!isHeldSalesPanelOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setHeldSalesPanelOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isHeldSalesPanelOpen]);

  if (!isHeldSalesPanelOpen) return null;

  const handleResume = (sale) => {
    loadCart(sale);
    removeHeldSale(sale.id);
    setHeldSalesPanelOpen(false);
  };

  return (
    <div className="search-panel">
      <div className="search-panel-header">
        <h2 className="flex-1 text-lg font-semibold">{t('held_sales')}</h2>
        <button className="btn btn-ghost btn-icon" onClick={() => setHeldSalesPanelOpen(false)}>
          <X size={24} />
        </button>
      </div>
      
      <div className="search-panel-results">
        {heldSales.length === 0 ? (
          <div className="empty-state">
            <Clock size={48} className="mb-4 text-muted" />
            <p>{t('no_held_sales')}</p>
          </div>
        ) : (
          <div className="held-sales-list">
            {heldSales.map((sale) => {
              const items = JSON.parse(sale.items);
              const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
              
              return (
                <div key={sale.id} className="held-sale-card" onClick={() => handleResume(sale)}>
                  <div className="held-sale-info">
                    <div className="customer">{sale.customerName || 'Walk-in'}</div>
                    <div className="details flex items-center gap-4 mt-1">
                      <span className="flex items-center gap-1">
                        <Clock size={14} />
                        {formatDate(sale.heldAt, 'time')}
                      </span>
                      <span>{itemCount} items</span>
                    </div>
                  </div>
                  <div className="held-sale-total">{formatCurrency(sale.subtotal, true)}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default HeldSalesPanel;
