import React, { useRef, useEffect, useState } from 'react';
import { useTranslation } from '../../i18n';
import useUIStore from '../../stores/useUIStore';
import useCartStore from '../../stores/useCartStore';
import { formatTime } from '../../utils/formatters';
import { Search, Clock, Settings as SettingsIcon, RotateCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TopBar = ({ onBarcodeScan, onPay, isProcessing }) => {
  const { t } = useTranslation();
  const { setSearchPanelOpen } = useUIStore();
  const [time, setTime] = useState(formatTime());
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const resetDailyTotal = useCartStore(state => state.resetDailyTotal);
  
  useEffect(() => {
    const timer = setInterval(() => setTime(formatTime()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const focusInput = () => {
      if (
        document.activeElement.tagName !== 'INPUT' && 
        document.activeElement.tagName !== 'TEXTAREA' &&
        !document.querySelector('.modal-overlay') &&
        !document.querySelector('.search-panel')
      ) {
        inputRef.current?.focus();
      }
    };
    document.addEventListener('click', focusInput);
    focusInput();
    return () => document.removeEventListener('click', focusInput);
  }, []);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      if (e.target.value.trim()) {
        onBarcodeScan(e.target.value.trim());
        e.target.value = '';
      } else {
        if (onPay && !isProcessing) onPay();
      }
    }
    if (e.key === 'F8') {
      e.preventDefault();
      setSearchPanelOpen(true);
    }
  };

  const handleResetTotal = () => {
    if (confirm("Voulez-vous réinitialiser le total journalier ?")) {
      resetDailyTotal();
    }
  };

  return (
    <div className="pos-topbar">
      <input
        ref={inputRef}
        type="text"
        className="barcode-input"
        placeholder={t('barcode_placeholder')}
        onKeyDown={handleKeyDown}
        autoFocus
      />
      
      <button className="btn btn-ghost btn-icon" onClick={() => setSearchPanelOpen(true)} title={`${t('search')} (F8)`}>
        <Search size={20} />
      </button>

      <div className="pos-topbar-info">
        <div className="flex items-center gap-2 text-muted font-mono">
          <Clock size={16} />
          <span>{time}</span>
        </div>
        
        <button className="btn btn-ghost btn-icon text-accent-danger" onClick={handleResetTotal} title="Reset Daily Total">
          <RotateCcw size={20} />
        </button>
        
        <button className="btn btn-ghost btn-icon text-secondary" onClick={() => navigate('/dashboard')} title="Management Panel">
          <SettingsIcon size={20} />
        </button>
      </div>
    </div>
  );
};

export default TopBar;
