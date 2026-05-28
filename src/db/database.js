// SQLite Database Adapter
// Automatically detects and uses Electron's native SQLite backend,
// falling back to in-browser WebAssembly SQLite (sql.js) for browser preview.

const initSqlJs = window.initSqlJs;
let browserDb = null;
let SQL = null;
const DB_STORE_NAME = 'pos_sqlite_db';
const DB_FILE_NAME = 'pos_database.sqlite';

/**
 * Load SQLite database from IndexedDB (for browser fallback)
 */
async function loadDatabaseFromIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_STORE_NAME, 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('files')) {
        db.createObjectStore('files');
      }
    };
    request.onsuccess = (e) => {
      const idb = e.target.result;
      const transaction = idb.transaction('files', 'readonly');
      const store = transaction.objectStore('files');
      const getRequest = store.get(DB_FILE_NAME);
      getRequest.onsuccess = () => resolve(getRequest.result);
      getRequest.onerror = () => reject(getRequest.error);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Persist SQLite database to IndexedDB (for browser fallback)
 */
async function saveDatabaseToIndexedDB(data) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_STORE_NAME, 1);
    request.onsuccess = (e) => {
      const idb = e.target.result;
      const transaction = idb.transaction('files', 'readwrite');
      const store = transaction.objectStore('files');
      const putRequest = store.put(data, DB_FILE_NAME);
      putRequest.onsuccess = () => resolve();
      putRequest.onerror = () => reject(putRequest.error);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Initialize database
 */
export async function initDB() {
  // If running inside Electron, native DB is already initialized by the main process
  if (window.api && window.api.dbQuerySync) {
    console.log('✓ Connected to native Electron SQLite backend.');
    return true;
  }

  // Browser Fallback (development/preview mode)
  if (browserDb) return browserDb;
  console.warn('⚠ Electron native API not detected. Falling back to in-browser WebAssembly SQLite.');

  try {
    SQL = await initSqlJs({
      locateFile: file => `/${file}`
    });

    const savedDb = await loadDatabaseFromIndexedDB();
    if (savedDb) {
      browserDb = new SQL.Database(savedDb);
    } else {
      browserDb = new SQL.Database();
      createBrowserTables();
    }
    return browserDb;
  } catch (error) {
    console.error('Failed to initialize browser fallback database:', error);
    throw error;
  }
}

/**
 * Persist database (only relevant for browser fallback)
 */
export async function persistDB() {
  if (window.api) return; // Electron writes natively to disk on execution, no manual persistence needed!
  
  if (!browserDb) return;
  const data = browserDb.export();
  await saveDatabaseToIndexedDB(data);
}

/**
 * Run synchronous query and return array of objects
 */
export function execute(query, params = {}) {
  // 1. Electron Mode
  if (window.api && window.api.dbQuerySync) {
    const res = window.api.dbQuerySync(query, params);
    if (res && res.error) {
      console.error('Electron DB Error:', res.error);
      throw new Error(res.error);
    }
    return res || [];
  }

  // 2. Browser Fallback Mode
  if (!browserDb) {
    console.warn('Database not initialized. Please wait...');
    return [];
  }

  const stmt = browserDb.prepare(query);
  stmt.bind(params);
  
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();

  // Persist schema modifications or inserts in browser fallback
  if (query.trim().toUpperCase().match(/^(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)/)) {
    persistDB();
  }

  return results;
}

/**
 * Run synchronous query and return first matching row
 */
export function queryOne(query, params = {}) {
  const results = execute(query, params);
  return results && results.length > 0 ? results[0] : null;
}

/**
 * Get raw DB object (only relevant for browser fallback mode)
 */
export function getDb() {
  return browserDb;
}

/**
 * Create tables for browser fallback
 */
function createBrowserTables() {
  if (!browserDb) return;
  
  browserDb.run(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      categoryId TEXT,
      costPrice REAL NOT NULL,
      sellingPrice REAL NOT NULL,
      stock REAL NOT NULL DEFAULT 0,
      minStock REAL NOT NULL DEFAULT 0,
      unitType TEXT NOT NULL,
      isWeighted INTEGER NOT NULL DEFAULT 0,
      taxRate REAL NOT NULL DEFAULT 0,
      image TEXT,
      expirationDate TEXT,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS barcodes (
      id TEXT PRIMARY KEY,
      barcode TEXT UNIQUE NOT NULL,
      productId TEXT NOT NULL,
      label TEXT,
      multiplier REAL NOT NULL DEFAULT 1,
      FOREIGN KEY(productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT,
      sortOrder INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      sessionId TEXT,
      cashierId TEXT,
      customerId TEXT,
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      discountType TEXT,
      tax REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      received REAL NOT NULL,
      change REAL NOT NULL,
      paymentMethod TEXT NOT NULL,
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      receiptNumber TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id TEXT PRIMARY KEY,
      saleId TEXT NOT NULL,
      productId TEXT NOT NULL,
      productName TEXT NOT NULL,
      quantity REAL NOT NULL,
      unitPrice REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      FOREIGN KEY(saleId) REFERENCES sales(id)
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      productId TEXT NOT NULL,
      type TEXT NOT NULL,
      quantity REAL NOT NULL,
      previousStock REAL NOT NULL,
      newStock REAL NOT NULL,
      reference TEXT,
      notes TEXT,
      userId TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY(productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT,
      balance REAL NOT NULL DEFAULT 0,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS held_sales (
      id TEXT PRIMARY KEY,
      sessionId TEXT,
      cashierId TEXT,
      customerName TEXT,
      items TEXT NOT NULL,
      subtotal REAL NOT NULL,
      heldAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      productId TEXT NOT NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  persistDB();
}
