import React, { useState, useEffect } from 'react';
import useCartStore from '../../stores/useCartStore';
import useUIStore from '../../stores/useUIStore';
import { useTranslation } from '../../i18n';
import { X } from 'lucide-react';

const QuantityModal = ({ selectedIndex }) => {
  const { items, updateQuantity } = useCartStore();
  const { isQuantityModalOpen, setQuantityModalOpen } = useUIStore();
  const { t } = useTranslation();
  
  const [qtyStr, setQtyStr] = useState('');
  
  const item = items[selectedIndex];

  useEffect(() => {
    if (isQuantityModalOpen && item) {
      // Pre-fill with current quantity if it's not 1
      setQtyStr(item.quantity === 1 ? '' : item.quantity.toString());
    } else {
      setQtyStr('');
    }
  }, [isQuantityModalOpen, item]);

  useEffect(() => {
    if (!isQuantityModalOpen) return;

    const handleKeyDown = (e) => {
      if (['Escape', 'Enter', 'Backspace'].includes(e.key) || /^[0-9.]$/.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (e.key === 'Escape') {
        setQuantityModalOpen(false);
      } else if (e.key === 'Enter') {
        handleConfirm();
      } else if (e.key === 'Backspace') {
        setQtyStr(prev => prev.slice(0, -1));
      } else if (/^[0-9.]$/.test(e.key)) {
        if (e.key === '.' && qtyStr.includes('.')) return;
        setQtyStr(prev => prev + e.key);
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isQuantityModalOpen, qtyStr]);

  if (!isQuantityModalOpen || !item) return null;

  const handleNumpad = (num) => {
    if (num === '.' && qtyStr.includes('.')) return;
    setQtyStr(prev => prev + num);
  };

  const handleConfirm = () => {
    const qty = parseFloat(qtyStr);
    if (!isNaN(qty) && qty > 0) {
      updateQuantity(selectedIndex, qty);
    }
    setQuantityModalOpen(false);
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-sm">
        <div className="modal-header">
          <h2>{t('set_quantity')}</h2>
          <button className="btn btn-ghost btn-icon" onClick={() => setQuantityModalOpen(false)}>
            <X size={24} />
          </button>
        </div>
        
        <div className="modal-body">
          <div className="text-center mb-4">
            <h4 className="font-medium text-primary-accent mb-1">{item.productName}</h4>
            <p className="text-sm text-muted">{t('enter_quantity')}</p>
          </div>
          
          <input
            type="text"
            className="input input-xl text-center mb-4"
            value={qtyStr}
            readOnly
            placeholder="1"
          />
          
          <div className="numpad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
              <button key={num} className="numpad-btn" onClick={() => handleNumpad(num.toString())}>
                {num}
              </button>
            ))}
            <button className="numpad-btn danger" onClick={() => setQtyStr('')}>C</button>
            <button className="numpad-btn" onClick={() => handleNumpad('0')}>0</button>
            <button className="numpad-btn" onClick={() => handleNumpad('.')}>.</button>
          </div>
        </div>
        
        <div className="modal-footer">
          <button className="btn btn-ghost w-full justify-center" onClick={() => setQuantityModalOpen(false)}>
            {t('cancel')} (ESC)
          </button>
          <button className="btn btn-primary w-full justify-center" onClick={handleConfirm}>
            {t('confirm')} (ENTER)
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuantityModal;
