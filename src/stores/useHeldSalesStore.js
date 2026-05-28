import { create } from 'zustand';
import { execute } from '../db/database';
import { generateId } from '../utils/formatters';

const useHeldSalesStore = create((set) => ({
  heldSales: [],
  
  loadHeldSales: () => {
    try {
      const sales = execute('SELECT * FROM held_sales ORDER BY heldAt DESC');
      set({ heldSales: sales });
    } catch (e) {
      console.error('Failed to load held sales', e);
    }
  },

  holdSale: (saleData) => {
    try {
      const id = generateId();
      execute(`INSERT INTO held_sales (id, sessionId, cashierId, customerName, items, subtotal, heldAt)
        VALUES ($id, '', '', $customerName, $items, $subtotal, $heldAt)`, {
        $id: id,
        $customerName: saleData.customerName || '',
        $items: JSON.stringify(saleData.items),
        $subtotal: saleData.subtotal,
        $heldAt: new Date().toISOString()
      });
      
      const sales = execute('SELECT * FROM held_sales ORDER BY heldAt DESC');
      set({ heldSales: sales });
      return id;
    } catch (e) {
      console.error('Failed to hold sale', e);
      return null;
    }
  },

  removeHeldSale: (id) => {
    try {
      execute('DELETE FROM held_sales WHERE id = $id', { $id: id });
      const sales = execute('SELECT * FROM held_sales ORDER BY heldAt DESC');
      set({ heldSales: sales });
    } catch (e) {
      console.error('Failed to remove held sale', e);
    }
  }
}));

export default useHeldSalesStore;
