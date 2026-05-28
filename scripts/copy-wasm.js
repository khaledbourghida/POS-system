import { copyFileSync, mkdirSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcWasm = resolve(__dirname, '../node_modules/sql.js/dist/sql-wasm.wasm');
const srcJs = resolve(__dirname, '../node_modules/sql.js/dist/sql-wasm.js');
const publicDir = resolve(__dirname, '../public');
const destWasm = resolve(publicDir, 'sql-wasm.wasm');
const destJs = resolve(publicDir, 'sql-wasm.js');

if (!existsSync(publicDir)) {
  mkdirSync(publicDir, { recursive: true });
}

if (existsSync(srcWasm) && existsSync(srcJs)) {
  copyFileSync(srcWasm, destWasm);
  copyFileSync(srcJs, destJs);
  console.log('✓ Copied sql-wasm.wasm and sql-wasm.js to public/');
} else {
  console.warn('⚠ sql-wasm files not found in node_modules. Run npm install first.');
}
