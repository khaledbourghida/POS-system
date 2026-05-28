import { execute, queryOne } from '../db/database';
import { generateReceiptNumber } from './formatters';
import { printReceipt } from './print';
import sounds from './sound';
import useCartStore from '../stores/useCartStore';

export const processCheckout = async () => {
  const cartStore = useCartStore.getState();
  const { items, subtotal, discount, taxTotal, total, discountType, clearCart, addToDailyTotal } = cartStore;
  
  if (items.length === 0) return false;

  try {
    const saleId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2);
    const receiptNum = generateReceiptNumber();
    const now = new Date().toISOString();

    execute(`INSERT INTO sales 
      (id, sessionId, cashierId, subtotal, discount, discountType, tax, total, received, change, paymentMethod, status, createdAt, receiptNumber)
      VALUES ($id, '', '', $subtotal, $discount, $discountType, $tax, $total, $received, $change, 'cash', 'completed', $now, $receiptNum)`, {
      $id: saleId,
      $subtotal: subtotal,
      $discount: discount,
      $discountType: discountType,
      $tax: taxTotal,
      $total: total,
      $received: total,
      $change: 0,
      $now: now,
      $receiptNum: receiptNum
    });

    items.forEach(item => {
      const itemId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2);
      
      execute(`INSERT INTO sale_items 
        (id, saleId, productId, productName, quantity, unitPrice, discount, total)
        VALUES ($id, $saleId, $productId, $productName, $quantity, $unitPrice, $discount, $total)`, {
        $id: itemId,
        $saleId: saleId,
        $productId: item.productId,
        $productName: item.productName,
        $quantity: item.quantity,
        $unitPrice: item.unitPrice,
        $discount: item.discount,
        $total: item.total
      });

      const product = queryOne('SELECT stock FROM products WHERE id = $id', { $id: item.productId });
      if (product) {
        const newStock = product.stock - item.quantity;
        
        execute(`UPDATE products SET stock = $newStock, updatedAt = $now WHERE id = $id`, {
          $newStock: newStock,
          $id: item.productId,
          $now: now
        });

        execute(`INSERT INTO stock_movements 
          (id, productId, type, quantity, previousStock, newStock, userId, reference, createdAt)
          VALUES ($id, $productId, 'sale', $quantity, $previousStock, $newStock, '', $reference, $now)`, {
          $id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2),
          $productId: item.productId,
          $quantity: item.quantity,
          $previousStock: product.stock,
          $newStock: newStock,
          $reference: receiptNum,
          $now: now
        });
      }
    });

    const storeName = queryOne("SELECT value FROM settings WHERE key = 'storeName'")?.value || 'Store';
    const storePhone = queryOne("SELECT value FROM settings WHERE key = 'storePhone'")?.value || '';
    
    printReceipt({
      receiptNumber: receiptNum,
      createdAt: now,
      cashierName: 'Owner',
      items,
      subtotal,
      discount,
      tax: taxTotal,
      total,
      received: total,
      change: 0,
      paymentMethod: 'cash'
    }, { name: storeName, phone: storePhone });

    sounds.success();
    const finalTotal = total;
    clearCart();
    addToDailyTotal(finalTotal);
    return true;

  } catch (e) {
    console.error('Checkout failed', e);
    sounds.error();
    return false;
  }
};
