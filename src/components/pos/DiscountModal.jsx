import React, { useState, useEffect } from 'react';
import useCartStore from '../../stores/useCartStore';
import useUIStore from '../../stores/useUIStore';
import { useTranslation } from '../../i18n';
import { X, Percent, Hash } from 'lucide-react';

const DiscountModal = () => {
  const { setDiscount, discount: currentDiscount, discountType: currentType } = useCartStore();
  const { isDiscountModalOpen, setDiscountModalOpen } = useUIStore();
  const { t } = useTranslation();
  
  const [valStr, setValStr] = useState('');
  const [type, setType] = useState('percentage');

  useEffect(() => {
    if (isDiscountModalOpen) {
      setValStr(currentDiscount > 0 ? currentDiscount.toString() : '');
      setType(currentType);
    }
  }, [isDiscountModalOpen, currentDiscount, currentType]);

  useEffect(() => {
    if (!isDiscountModalOpen) return;
    const handleKeyDown = (e) => {
      if (['Escape', 'Enter', 'Backspace'].includes(e.key) || /^[0-9.]$/.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.key === 'Escape') setDiscountModalOpen(false);
      else if (e.key === 'Enter') handleConfirm();
      else if (e.key === 'Backspace') setValStr(prev => prev.slice(0, -1));
      else if (/^[0-9.]$/.test(e.key)) {
        if (e.key === '.' && valStr.includes('.')) return;
        setValStr(prev => prev + e.key);
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isDiscountModalOpen, valStr, type]);

  if (!isDiscountModalOpen) return null;

  const handleNumpad = (num) => {
    if (num === '.' && valStr.includes('.')) return;
    setValStr(prev => prev + num);
  };

  const handleConfirm = () => {
    const val = parseFloat(valStr) || 0;
    setDiscount(val, type);
    setDiscountModalOpen(false);
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-sm">
        <div className="modal-header">
          <h2>{t('apply_discount')}</h2>
          <button className="btn btn-ghost btn-icon" onClick={() => setDiscountModalOpen(false)}>
            <X size={24} />
          </button>
        </div>
        
        <div className="modal-body">
          <div className="flex gap-2 mb-4">
            <button className={`btn flex-1 ${type === 'percentage' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setType('percentage')}>
              <Percent size={18} /> {t('percentage')}
            </button>
            <button className={`btn flex-1 ${type === 'fixed' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setType('fixed')}>
              <Hash size={18} /> {t('fixed_amount')}
            </button>
          </div>
          
          <div className="relative mb-4">
            <input type="text" className="input input-xl text-center" value={valStr} readOnly placeholder="0" />
            <span className="absolute end-4 top-1/2 -translate-y-1/2 text-muted font-bold text-xl">
              {type === 'percentage' ? '%' : ''}
            </span>
          </div>
          
          <div className="numpad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
              <button key={num} className="numpad-btn" onClick={() => handleNumpad(num.toString())}>{num}</button>
            ))}
            <button className="numpad-btn danger" onClick={() => setValStr('')}>C</button>
            <button className="numpad-btn" onClick={() => handleNumpad('0')}>0</button>
            <button className="numpad-btn" onClick={() => handleNumpad('.')}>.</button>
          </div>
        </div>
        
        <div className="modal-footer">
          <button className="btn btn-ghost w-full justify-center" onClick={() => setDiscountModalOpen(false)}>{t('cancel')} (ESC)</button>
          <button className="btn btn-primary w-full justify-center" onClick={handleConfirm}>{t('confirm')} (ENTER)</button>
        </div>
      </div>
    </div>
  );
};

export default DiscountModal;
