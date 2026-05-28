import { execute, queryOne, persistDB } from './database';
import { generateId } from '../utils/formatters';

export async function seedDatabase() {
  // Check if already seeded
  const settingsCount = queryOne("SELECT COUNT(*) as count FROM settings WHERE key = 'storeName'");
  if (settingsCount && settingsCount.count > 0) {
    console.log('Database already seeded.');
    return;
  }

  console.log('Seeding database...');

  // Categories
  const categories = [
    { id: generateId(), name: 'Drinks', color: '#3498db' },
    { id: generateId(), name: 'Snacks', color: '#e67e22' },
    { id: generateId(), name: 'Dairy', color: '#f1c40f' }
  ];

  categories.forEach((cat, index) => {
    execute(`INSERT INTO categories (id, name, color, sortOrder) VALUES ($id, $name, $color, $sortOrder)`, {
      $id: cat.id,
      $name: cat.name,
      $color: cat.color,
      $sortOrder: index
    });
  });

  // Products
  const products = [
    {
      name: 'Coca Cola 1L',
      categoryId: categories[0].id,
      costPrice: 80,
      sellingPrice: 100,
      stock: 50,
      barcode: '11111111'
    },
    {
      name: 'Water 1.5L',
      categoryId: categories[0].id,
      costPrice: 20,
      sellingPrice: 30,
      stock: 100,
      barcode: '22222222'
    },
    {
      name: 'Chips',
      categoryId: categories[1].id,
      costPrice: 40,
      sellingPrice: 50,
      stock: 30,
      barcode: '33333333'
    },
    {
      name: 'Milk 1L',
      categoryId: categories[2].id,
      costPrice: 90,
      sellingPrice: 100,
      stock: 20,
      barcode: '44444444'
    }
  ];

  products.forEach(p => {
    const productId = generateId();
    execute(`INSERT INTO products (id, name, categoryId, costPrice, sellingPrice, stock, minStock, unitType, isWeighted, taxRate, isActive, createdAt, updatedAt) 
      VALUES ($id, $name, $categoryId, $costPrice, $sellingPrice, $stock, 5, 'piece', 0, 0, 1, $now, $now)`, {
      $id: productId,
      $name: p.name,
      $categoryId: p.categoryId,
      $costPrice: p.costPrice,
      $sellingPrice: p.sellingPrice,
      $stock: p.stock,
      $now: new Date().toISOString()
    });

    execute(`INSERT INTO barcodes (id, barcode, productId, multiplier) VALUES ($id, $barcode, $productId, 1)`, {
      $id: generateId(),
      $barcode: p.barcode,
      $productId: productId
    });
    
    // Add initial stock movement
    execute(`INSERT INTO stock_movements (id, productId, type, quantity, previousStock, newStock, userId, createdAt)
      VALUES ($id, $productId, 'purchase', $quantity, 0, $quantity, $userId, $now)`, {
      $id: generateId(),
      $productId: productId,
      $quantity: p.stock,
      $userId: 'Owner',
      $now: new Date().toISOString()
    });
  });

  // Settings
  execute(`INSERT INTO settings (key, value) VALUES ('currencyCode', 'DZD')`);
  execute(`INSERT INTO settings (key, value) VALUES ('storeName', 'My POS Store')`);
  
  await persistDB();
  console.log('Seeding complete.');
}
