import { create } from 'zustand';

const useUIStore = create((set) => ({
  isQuantityModalOpen: false,
  isDiscountModalOpen: false,
  isSearchPanelOpen: false,
  isHeldSalesPanelOpen: false,
  isCreateProductModalOpen: false,
  unknownBarcode: '',
  
  setQuantityModalOpen: (isOpen) => set({ isQuantityModalOpen: isOpen }),
  setDiscountModalOpen: (isOpen) => set({ isDiscountModalOpen: isOpen }),
  setSearchPanelOpen: (isOpen) => set({ isSearchPanelOpen: isOpen }),
  setHeldSalesPanelOpen: (isOpen) => set({ isHeldSalesPanelOpen: isOpen }),
  setCreateProductModalOpen: (isOpen, barcode = '') => set({ 
    isCreateProductModalOpen: isOpen, 
    unknownBarcode: barcode 
  }),
  
  closeAllModals: () => set({
    isQuantityModalOpen: false,
    isDiscountModalOpen: false,
    isSearchPanelOpen: false,
    isHeldSalesPanelOpen: false,
    isCreateProductModalOpen: false
  })
}));

export default useUIStore;
