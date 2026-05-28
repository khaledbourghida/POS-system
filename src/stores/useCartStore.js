import { create } from 'zustand';
import { execute, queryOne } from '../db/database';
import { generateId } from '../utils/formatters';
import sounds from '../utils/sound';

const calculateTotals = (items, discount, discountType) => {
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const taxTotal = items.reduce((sum, item) => sum + ((item.total * item.taxRate) / 100), 0);
  
  let discountAmount = 0;
  if (discountType === 'percentage') {
    discountAmount = (subtotal * discount) / 100;
  } else {
    discountAmount = discount;
  }
  const total = subtotal - discountAmount + taxTotal;
  
  return { subtotal, taxTotal, total };
};

// --- Daily Total helpers (persisted in SQLite settings table) ---
function loadDailyTotalFromDB() {
  try {
    const row = queryOne("SELECT value FROM settings WHERE key = 'dailyTotal'");
    return row ? parseFloat(row.value) || 0 : 0;
  } catch { return 0; }
}

function saveDailyTotalToDB(val) {
  try {
    const existing = queryOne("SELECT value FROM settings WHERE key = 'dailyTotal'");
    if (existing) {
      execute("UPDATE settings SET value = $v WHERE key = 'dailyTotal'", { $v: val.toString() });
    } else {
      execute("INSERT INTO settings (key, value) VALUES ('dailyTotal', $v)", { $v: val.toString() });
    }
  } catch (e) { console.error('Failed to save dailyTotal', e); }
}

const useCartStore = create((set, get) => ({
  items: [],
  discount: 0,
  discountType: 'percentage',
  subtotal: 0,
  taxTotal: 0,
  total: 0,       // current cart total (the sous-total area uses subtotal, payment uses total)
  dailyTotal: 0,  // running daily total persisted in DB
  
  // Load dailyTotal from DB on app start
  initDailyTotal: () => {
    const val = loadDailyTotalFromDB();
    set({ dailyTotal: val });
  },

  // Add a completed sale amount to the daily running total
  addToDailyTotal: (amount) => set((state) => {
    const newVal = state.dailyTotal + amount;
    saveDailyTotalToDB(newVal);
    return { dailyTotal: newVal };
  }),

  // Reset daily total to 0 (manual button)
  resetDailyTotal: () => {
    saveDailyTotalToDB(0);
    set({ dailyTotal: 0 });
  },

  addItem: (product, quantity = 1) => set((state) => {
    const existingIndex = state.items.findIndex(i => i.productId === product.id);
    let newItems = [...state.items];
    
    const dbProduct = queryOne('SELECT stock FROM products WHERE id = $id', { $id: product.id });
    const availableStock = dbProduct ? dbProduct.stock : product.stock;

    let currentQty = 0;
    if (existingIndex >= 0) {
      currentQty = newItems[existingIndex].quantity;
    }
    
    if (currentQty + quantity > availableStock) {
      sounds.error();
      alert(`Stock insuffisant ! Stock disponible: ${availableStock}`);
      return state;
    }
    
    if (existingIndex >= 0) {
      const item = newItems[existingIndex];
      const newQty = item.quantity + quantity;
      newItems[existingIndex] = {
        ...item,
        quantity: newQty,
        total: newQty * item.unitPrice * (1 - item.discount / 100)
      };
    } else {
      newItems.push({
        id: generateId(),
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice: product.sellingPrice,
        taxRate: product.taxRate || 0,
        discount: 0,
        total: quantity * product.sellingPrice
      });
    }
    
    return { 
      items: newItems,
      ...calculateTotals(newItems, state.discount, state.discountType)
    };
  }),

  removeItem: (index) => set((state) => {
    const newItems = state.items.filter((_, i) => i !== index);
    return { 
      items: newItems,
      ...calculateTotals(newItems, state.discount, state.discountType)
    };
  }),

  updateQuantity: (index, quantity) => set((state) => {
    let newItems = [...state.items];
    const item = newItems[index];
    if (!item) return state;

    const dbProduct = queryOne('SELECT stock FROM products WHERE id = $id', { $id: item.productId });
    const availableStock = dbProduct ? dbProduct.stock : 0;

    if (quantity > availableStock) {
      sounds.error();
      alert(`Stock insuffisant ! Stock disponible: ${availableStock}`);
      return state;
    }

    newItems[index] = {
      ...item,
      quantity,
      total: quantity * item.unitPrice * (1 - item.discount / 100)
    };
    return { 
      items: newItems,
      ...calculateTotals(newItems, state.discount, state.discountType)
    };
  }),

  clearCart: () => set({ 
    items: [], 
    discount: 0, 
    discountType: 'percentage',
    subtotal: 0,
    taxTotal: 0,
    total: 0
    // NOTE: dailyTotal is NOT reset here — it persists
  }),

  setDiscount: (value, type = 'percentage') => set((state) => {
    return { 
      discount: value, 
      discountType: type,
      ...calculateTotals(state.items, value, type)
    };
  }),
  
  loadCart: (heldSale) => set((state) => {
    const newItems = JSON.parse(heldSale.items);
    const discount = heldSale.discount || 0;
    const discountType = heldSale.discountType || 'percentage';
    return {
      items: newItems,
      discount,
      discountType,
      ...calculateTotals(newItems, discount, discountType)
    };
  })
}));

export default useCartStore;
