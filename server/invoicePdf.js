const { jsPDF } = require('jspdf');

/**
 * Generates a professional Ancy Loveeee PDF invoice buffer in memory.
 * Never persisted to the database — only structured order data is stored.
 */
function generateInvoicePdfBuffer(order) {
  const doc = new jsPDF();
  const businessName = 'Ancy Loveeee';

  // Header band
  doc.setFillColor(15, 15, 17);
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(businessName, 18, 17);
  doc.setFontSize(9.5);
  doc.text('Handcrafted Dolls, Collectibles & Gift Boutique', 18, 25);

  doc.setFontSize(11);
  doc.text('TAX / SALES INVOICE', 192, 17, { align: 'right' });
  doc.setFontSize(9.5);
  doc.text(`Invoice: ${order.invoice_no}`, 192, 25, { align: 'right' });

  // Customer & Order Metadata
  doc.setTextColor(15, 15, 17);
  doc.setFontSize(10);
  doc.text('Billed To:', 18, 46);
  doc.setFontSize(11);
  doc.text(String(order.customer_name || ''), 18, 53);
  doc.setFontSize(9.5);
  doc.setTextColor(100, 100, 110);
  doc.text(`WhatsApp: ${order.customer_whatsapp || ''}`, 18, 59);
  if (order.address) {
    doc.text(`Address: ${order.address}`, 18, 65);
  }

  doc.setTextColor(15, 15, 17);
  doc.text(`Date: ${order.payment_date || ''}`, 192, 46, { align: 'right' });
  doc.text(`Order Type: ${order.order_type || 'Walk-in Retail'}`, 192, 53, { align: 'right' });
  doc.text(`Payment: ${order.payment_method || 'UPI'}`, 192, 59, { align: 'right' });

  // Table Header
  let y = 76;
  doc.setFillColor(244, 245, 247);
  doc.rect(18, y, 174, 9, 'F');
  doc.setFontSize(9);
  doc.setTextColor(85, 85, 92);
  doc.text('ITEM', 22, y + 6);
  doc.text('QTY', 124, y + 6, { align: 'right' });
  doc.text('PRICE', 156, y + 6, { align: 'right' });
  doc.text('TOTAL', 188, y + 6, { align: 'right' });

  y += 15;
  doc.setTextColor(15, 15, 17);
  doc.setFontSize(9.5);

  const items = Array.isArray(order.items) ? order.items : [];
  for (const item of items) {
    doc.text(String(item.name || 'Doll Item').slice(0, 48), 22, y);
    doc.text(String(item.qty || 1), 124, y, { align: 'right' });
    doc.text(`INR ${Number(item.unit_price || 0).toLocaleString('en-IN')}`, 156, y, { align: 'right' });
    doc.text(`INR ${Number(item.line_total || 0).toLocaleString('en-IN')}`, 188, y, { align: 'right' });
    y += 8;
  }

  if (order.gift_wrap) {
    doc.setFontSize(9);
    doc.setTextColor(240, 100, 60);
    doc.text(
      `Complimentary Gift Wrap${order.gift_message ? ` — "${order.gift_message}"` : ''}`,
      22,
      y + 2
    );
    y += 9;
  }

  // Totals
  y += 4;
  doc.setDrawColor(230, 232, 236);
  doc.line(18, y, 192, y);
  y += 9;

  doc.setFontSize(9.5);
  doc.setTextColor(85, 85, 92);
  doc.text('Subtotal:', 140, y);
  doc.setTextColor(15, 15, 17);
  doc.text(`INR ${Number(order.subtotal || 0).toLocaleString('en-IN')}`, 188, y, { align: 'right' });
  y += 7;

  if (Number(order.discount || 0) > 0) {
    doc.setTextColor(85, 85, 92);
    doc.text('Discount:', 140, y);
    doc.setTextColor(15, 15, 17);
    doc.text(`- INR ${Number(order.discount).toLocaleString('en-IN')}`, 188, y, { align: 'right' });
    y += 7;
  }

  doc.setFontSize(11);
  doc.text('Total Payable:', 140, y);
  doc.text(`INR ${Number(order.total_amount || 0).toLocaleString('en-IN')}`, 188, y, { align: 'right' });
  y += 8;

  doc.setFontSize(9.5);
  doc.setTextColor(30, 143, 87);
  doc.text('Amount Paid:', 140, y);
  doc.text(`INR ${Number(order.amount_paid || 0).toLocaleString('en-IN')}`, 188, y, { align: 'right' });
  y += 7;

  doc.setTextColor(Number(order.balance || 0) > 0 ? 240 : 85, Number(order.balance || 0) > 0 ? 100 : 85, Number(order.balance || 0) > 0 ? 60 : 92);
  doc.text('Balance Due:', 140, y);
  doc.text(`INR ${Number(order.balance || 0).toLocaleString('en-IN')}`, 188, y, { align: 'right' });

  // Footer
  doc.setFontSize(8.5);
  doc.setTextColor(125, 125, 132);
  doc.text(`Thank you for shopping with ${businessName}!`, 105, 280, { align: 'center' });

  return Buffer.from(doc.output('arraybuffer'));
}

module.exports = { generateInvoicePdfBuffer };
