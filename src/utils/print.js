import { formatCurrency, formatDate, getCurrencyConfig } from './formatters';

/**
 * Print a standard 80mm thermal receipt
 * Uses browser print API with specialized CSS
 */
export function printReceipt(sale, storeInfo) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '-1000px';
  iframe.style.bottom = '-1000px';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  const { symbol, position } = getCurrencyConfig();
  
  // Create receipt HTML
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt</title>
        <style>
          @page { margin: 0; size: 80mm auto; }
          body { 
            font-family: 'Courier New', Courier, monospace; 
            font-size: 12px; 
            margin: 0; 
            padding: 4mm;
            width: 72mm;
            color: #000;
          }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .header { border-bottom: 1px dashed #000; padding-bottom: 5px; margin-bottom: 5px; }
          .store-name { font-size: 16px; font-weight: bold; }
          .flex-between { display: flex; justify-content: space-between; }
          .items { border-bottom: 1px dashed #000; padding-bottom: 5px; margin-bottom: 5px; }
          .item { padding: 2px 0; }
          .totals { border-bottom: 1px dashed #000; padding-bottom: 5px; margin-bottom: 5px; }
          .total-line { padding: 2px 0; }
          .grand-total { font-weight: bold; font-size: 14px; padding: 4px 0; }
          .footer { text-align: center; font-size: 11px; padding-top: 5px; }
        </style>
      </head>
      <body>
        <div class="header center">
          <div class="store-name">${storeInfo.name || 'POS System'}</div>
          <div>${storeInfo.address || ''}</div>
          <div>${storeInfo.phone || ''}</div>
        </div>
        
        <div class="center" style="margin-bottom: 5px">
          <div>Receipt #: ${sale.receiptNumber}</div>
          <div>Date: ${formatDate(sale.createdAt, 'datetime')}</div>
          <div>Cashier: ${sale.cashierName}</div>
        </div>
        
        <div class="items">
          ${sale.items.map(item => `
            <div class="item">
              <div>${item.productName}</div>
              <div class="flex-between">
                <span>${item.quantity} x ${formatCurrency(item.unitPrice, false)}</span>
                <span>${formatCurrency(item.total, true)}</span>
              </div>
            </div>
          `).join('')}
        </div>
        
        <div class="totals">
          <div class="flex-between total-line">
            <span>Subtotal</span>
            <span>${formatCurrency(sale.subtotal, true)}</span>
          </div>
          ${sale.discount > 0 ? `
            <div class="flex-between total-line">
              <span>Discount</span>
              <span>-${formatCurrency(sale.discount, true)}</span>
            </div>
          ` : ''}
          ${sale.tax > 0 ? `
            <div class="flex-between total-line">
              <span>Tax</span>
              <span>${formatCurrency(sale.tax, true)}</span>
            </div>
          ` : ''}
          <div class="flex-between grand-total">
            <span>TOTAL</span>
            <span>${formatCurrency(sale.total, true)}</span>
          </div>
          <div class="flex-between total-line" style="margin-top: 5px">
            <span>Paid (${sale.paymentMethod})</span>
            <span>${formatCurrency(sale.received, true)}</span>
          </div>
          <div class="flex-between total-line">
            <span>Change</span>
            <span>${formatCurrency(sale.change, true)}</span>
          </div>
        </div>
        
        <div class="footer">
          <div>Thank you for your purchase!</div>
          <div>Please come again.</div>
        </div>
      </body>
    </html>
  `);
  doc.close();

  // Print when ready
  iframe.onload = () => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1000); // Remove iframe after a delay to ensure printing finishes
  };
}

export default printReceipt;
