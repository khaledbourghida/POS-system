const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

let mainWindow = null;
let db = null;

// Determine DB file path in AppData
const userDataPath = app.getPath('userData');
const dbFolder = path.join(userDataPath, 'database');
if (!fs.existsSync(dbFolder)) {
  fs.mkdirSync(dbFolder, { recursive: true });
}
const dbPath = path.join(dbFolder, 'pos_database.sqlite');
console.log('SQLite Database Path:', dbPath);

// Initialize DB and ensure tables exist
function initNativeDatabase() {
  db = new Database(dbPath, { verbose: console.log });
  db.pragma('journal_mode = WAL'); // Enable WAL mode for high-speed concurrent access

  // Create database tables
  db.exec(`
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
}

// ASYNC IPC Handlers for database operations
ipcMain.handle('db:query', async (event, { query, params }) => {
  try {
    const stmt = db.prepare(query);
    if (stmt.reader) {
      return stmt.all(params || {});
    } else {
      const info = stmt.run(params || {});
      return [info];
    }
  } catch (error) {
    console.error('Database async query failed:', error, '\nQuery:', query, '\nParams:', params);
    throw error;
  }
});

ipcMain.handle('db:transaction', async (event, queries) => {
  const runTransaction = db.transaction((queriesList) => {
    const results = [];
    for (const item of queriesList) {
      const stmt = db.prepare(item.query);
      if (stmt.reader) {
        results.push(stmt.all(item.params || {}));
      } else {
        results.push(stmt.run(item.params || {}));
      }
    }
    return results;
  });

  try {
    return runTransaction(queries);
  } catch (error) {
    console.error('Database async transaction failed:', error);
    throw error;
  }
});

// SYNCHRONOUS IPC Handlers for seamless compatibility with current React UI code
ipcMain.on('db:query-sync', (event, { query, params }) => {
  try {
    const stmt = db.prepare(query);
    if (stmt.reader) {
      event.returnValue = stmt.all(params || {});
    } else {
      const info = stmt.run(params || {});
      event.returnValue = [info];
    }
  } catch (error) {
    console.error('Database query sync failed:', error, '\nQuery:', query, '\nParams:', params);
    event.returnValue = { error: error.message };
  }
});

ipcMain.on('db:transaction-sync', (event, queries) => {
  const runTransaction = db.transaction((queriesList) => {
    const results = [];
    for (const item of queriesList) {
      const stmt = db.prepare(item.query);
      if (stmt.reader) {
        results.push(stmt.all(item.params || {}));
      } else {
        results.push(stmt.run(item.params || {}));
      }
    }
    return results;
  });

  try {
    event.returnValue = runTransaction(queries);
  } catch (error) {
    console.error('Database transaction sync failed:', error);
    event.returnValue = { error: error.message };
  }
});

// IPC Backup Handlers
const backupFolder = path.join(userDataPath, 'backups');
if (!fs.existsSync(backupFolder)) {
  fs.mkdirSync(backupFolder, { recursive: true });
}

ipcMain.handle('backup:create', async () => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupFolder, `backup_${timestamp}.sqlite`);
    await db.backup(backupPath);
    return { success: true, path: backupPath, filename: path.basename(backupPath) };
  } catch (err) {
    console.error('Backup creation failed:', err);
    throw err;
  }
});

ipcMain.handle('backup:list', async () => {
  try {
    if (!fs.existsSync(backupFolder)) return [];
    const files = fs.readdirSync(backupFolder);
    return files
      .filter(f => f.endsWith('.sqlite'))
      .map(f => {
        const filePath = path.join(backupFolder, f);
        const stat = fs.statSync(filePath);
        return {
          filename: f,
          path: filePath,
          size: stat.size,
          createdAt: stat.birthtime.toISOString()
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } catch (err) {
    console.error('List backups failed:', err);
    return [];
  }
});

// Electron window creation
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Supermarket POS System',
  });

  // In development, load the Vite dev server
  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    // In production, load the built index.html
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  initNativeDatabase();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (db) db.close();
    app.quit();
  }
});
