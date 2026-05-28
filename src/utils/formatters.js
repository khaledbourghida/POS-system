// Currency and date formatting utilities

// Default currency config — updated from settings
let currencyConfig = {
  code: 'DZD',
  symbol: 'د.ج',
  position: 'after', // 'before' or 'after'
  decimals: 2,
  thousandSeparator: ' ',
  decimalSeparator: '.',
};

export function setCurrencyConfig(config) {
  currencyConfig = { ...currencyConfig, ...config };
}

export function getCurrencyConfig() {
  return { ...currencyConfig };
}

/**
 * Format a number as currency
 * @param {number} amount
 * @param {boolean} showSymbol - whether to show currency symbol
 * @returns {string}
 */
export function formatCurrency(amount, showSymbol = true) {
  if (amount == null || isNaN(amount)) return '0.00';

  const { symbol, position, decimals, thousandSeparator, decimalSeparator } = currencyConfig;

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);

  // Format the number
  const parts = absAmount.toFixed(decimals).split('.');
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousandSeparator);
  const formatted = parts[1] ? `${intPart}${decimalSeparator}${parts[1]}` : intPart;

  const sign = isNegative ? '-' : '';

  if (!showSymbol) return `${sign}${formatted}`;

  if (position === 'before') {
    return `${sign}${symbol}${formatted}`;
  }
  return `${sign}${formatted} ${symbol}`;
}

/**
 * Format a number with commas
 * @param {number} num
 * @param {number} decimals
 * @returns {string}
 */
export function formatNumber(num, decimals = 0) {
  if (num == null || isNaN(num)) return '0';
  return num.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Format a date for display
 * @param {Date|string|number} date
 * @param {string} format - 'short', 'long', 'time', 'datetime'
 * @returns {string}
 */
export function formatDate(date, format = 'short') {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');

  switch (format) {
    case 'short':
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    case 'long':
      return d.toLocaleDateString('fr-FR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    case 'time':
      return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    case 'datetime':
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    case 'iso':
      return d.toISOString().split('T')[0];
    default:
      return d.toLocaleDateString();
  }
}

/**
 * Format time as HH:MM:SS for the clock
 * @returns {string}
 */
export function formatTime() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Generate a receipt number
 * @returns {string}
 */
export function generateReceiptNumber() {
  const now = new Date();
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const time = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const rand = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `REC-${date}-${time}-${rand}`;
}

/**
 * Generate a UUID v4
 * @returns {string}
 */
export function generateId() {
  return crypto.randomUUID ? crypto.randomUUID() : 
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
}

/**
 * Debounce a function
 * @param {Function} fn
 * @param {number} delay
 * @returns {Function}
 */
export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Calculate the start/end of today
 * @returns {{ start: Date, end: Date }}
 */
export function getToday() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Get the start/end of this week
 * @returns {{ start: Date, end: Date }}
 */
export function getThisWeek() {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay());
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Get the start/end of this month
 * @returns {{ start: Date, end: Date }}
 */
export function getThisMonth() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
}
