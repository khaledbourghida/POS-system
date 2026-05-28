import React, { useState, useEffect } from 'react';
import useCartStore from '../stores/useCartStore';
import useUIStore from '../stores/useUIStore';
import useHeldSalesStore from '../stores/useHeldSalesStore';
import { queryOne } from '../db/database';
import sounds from '../utils/sound';

import TopBar from '../components/pos/TopBar';
import CartTable from '../components/pos/CartTable';
import CheckoutPanel from '../components/pos/CheckoutPanel';
import HotkeysBar from '../components/pos/HotkeysBar';
import QuantityModal from '../components/pos/QuantityModal';
import DiscountModal from '../components/pos/DiscountModal';
import HeldSalesPanel from '../components/pos/HeldSalesPanel';
import SearchPanel from '../components/pos/SearchPanel';
import CreateProductModal from '../components/pos/CreateProductModal';
import { processCheckout } from '../utils/checkout';

const POSPage = () => {
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);
  const { items, addItem, removeItem, clearCart, subtotal } = useCartStore();
  const { 
    setQuantityModalOpen, 
    setDiscountModalOpen,
    setSearchPanelOpen,
    setHeldSalesPanelOpen,
    setCreateProductModalOpen,
    isQuantityModalOpen,
    isDiscountModalOpen,
    isSearchPanelOpen,
    isHeldSalesPanelOpen,
    isCreateProductModalOpen
  } = useUIStore();
  const { holdSale } = useHeldSalesStore();

  const [selectedRowIndex, setSelectedRowIndex] = useState(-1);

  const handlePayDirect = async () => {
    if (items.length === 0 || isProcessingCheckout) return;
    setIsProcessingCheckout(true);
    await processCheckout();
    setIsProcessingCheckout(false);
  };

  // --- BARCODE SCANNING LOGIC ---
  const handleBarcodeScan = (inputStr) => {
    if (!inputStr) return;

    let qty = 1;
    let barcode = inputStr;

    if (inputStr.includes('*')) {
      const parts = inputStr.split('*');
      if (parts.length === 2) {
        if (!isNaN(parts[0]) && parts[0] !== '') {
          qty = parseFloat(parts[0]);
          barcode = parts[1];
        } else if (!isNaN(parts[1]) && parts[1] !== '') {
          barcode = parts[0];
          qty = parseFloat(parts[1]);
        }
      }
    }

    const productRecord = queryOne(`
      SELECT p.*, b.multiplier 
      FROM products p
      JOIN barcodes b ON p.id = b.productId
      WHERE b.barcode = $barcode AND p.isActive = 1
    `, { $barcode: barcode });

    if (productRecord) {
      const finalQty = qty * (productRecord.multiplier || 1);
      addItem(productRecord, finalQty);
      sounds.scan();
      setSelectedRowIndex(useCartStore.getState().items.length - 1);
    } else {
      sounds.error();
      setCreateProductModalOpen(true, barcode);
    }
  };

  const handleQuickProductScan = (product) => {
    addItem(product, 1);
    sounds.scan();
    setSelectedRowIndex(useCartStore.getState().items.length - 1);
  };

  // --- GLOBAL HOTKEYS ---
  useEffect(() => {
    const isAnyModalOpen = isQuantityModalOpen || isDiscountModalOpen || isSearchPanelOpen || isHeldSalesPanelOpen || isCreateProductModalOpen;

    const handleGlobalKeyDown = (e) => {
      if (!e.key.startsWith('F') && document.activeElement.tagName === 'INPUT' && !document.activeElement.classList.contains('barcode-input')) {
        return;
      }

      // Quick quantity update with Shift + Number (1-9)
      if (e.shiftKey && e.code && (e.code.startsWith('Digit') || e.code.startsWith('Numpad'))) {
        const numStr = e.code.replace('Digit', '').replace('Numpad', '');
        const num = parseInt(numStr, 10);
        if (!isNaN(num) && num > 0 && !isAnyModalOpen && items.length > 0 && selectedRowIndex >= 0) {
          e.preventDefault();
          useCartStore.getState().updateQuantity(selectedRowIndex, num);
          sounds.click();
          return;
        }
      }

      switch (e.key) {
        case 'F2':
          e.preventDefault();
          if (!isAnyModalOpen && items.length > 0 && selectedRowIndex >= 0) {
            setQuantityModalOpen(true);
          }
          break;
        
        case 'F3':
          e.preventDefault();
          if (!isAnyModalOpen && items.length > 0 && selectedRowIndex >= 0) {
            removeItem(selectedRowIndex);
            setSelectedRowIndex(Math.max(-1, selectedRowIndex - 1));
          }
          break;
          
        case 'F4':
          e.preventDefault();
          if (!isAnyModalOpen && items.length > 0) {
            setDiscountModalOpen(true);
          }
          break;

        case 'F5':
          e.preventDefault();
          if (!isAnyModalOpen && items.length > 0) {
            holdSale({
              items,
              subtotal
            });
            clearCart();
            sounds.click();
          }
          break;

        case 'F6':
          e.preventDefault();
          if (!isAnyModalOpen) {
            setHeldSalesPanelOpen(true);
          }
          break;

        case 'F9':
          e.preventDefault();
          if (!isAnyModalOpen && items.length > 0) {
            handlePayDirect();
          }
          break;

        case 'ArrowUp':
          if (!isAnyModalOpen && items.length > 0) {
            e.preventDefault();
            setSelectedRowIndex(prev => Math.max(0, prev - 1));
          }
          break;

        case 'ArrowDown':
          if (!isAnyModalOpen && items.length > 0) {
            e.preventDefault();
            setSelectedRowIndex(prev => Math.min(items.length - 1, prev + 1));
          }
          break;

        case 'Escape':
          if (!isAnyModalOpen && items.length > 0) {
            e.preventDefault();
            if (confirm('Voulez-vous vider le panier et annuler la vente ?')) {
              clearCart();
              setSelectedRowIndex(-1);
              sounds.click();
            }
          }
          break;

        default:
          break;
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [items, selectedRowIndex, isQuantityModalOpen, isDiscountModalOpen, isSearchPanelOpen, isHeldSalesPanelOpen, isCreateProductModalOpen, subtotal, isProcessingCheckout]);

  return (
    <div className="pos-layout">
      <TopBar 
        onBarcodeScan={handleBarcodeScan} 
        onPay={handlePayDirect} 
        isProcessing={isProcessingCheckout}
      />
      
      <main className="pos-main">
        <section className="pos-cart-area relative">
          <CartTable 
            selectedIndex={selectedRowIndex} 
            setSelectedIndex={setSelectedRowIndex} 
          />
          <SearchPanel onSelect={handleQuickProductScan} />
          <HeldSalesPanel />
        </section>
        
        <section className="pos-checkout-area">
          <CheckoutPanel onQuickProductScan={handleQuickProductScan} />
        </section>
      </main>

      <HotkeysBar />

      <QuantityModal selectedIndex={selectedRowIndex} />
      <DiscountModal />
      <CreateProductModal />
    </div>
  );
};

export default POSPage;
