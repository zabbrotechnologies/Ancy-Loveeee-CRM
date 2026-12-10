const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');

const HEADER_IMG_PATH = path.join(__dirname, 'assets', 'invoice-header.jpg');
const FOOTER_IMG_PATH = path.join(__dirname, 'assets', 'invoice-footer.jpg');

const headerBase64 = fs.existsSync(HEADER_IMG_PATH)
  ? `data:image/jpeg;base64,${fs.readFileSync(HEADER_IMG_PATH).toString('base64')}`
  : null;
const footerBase64 = fs.existsSync(FOOTER_IMG_PATH)
  ? `data:image/jpeg;base64,${fs.readFileSync(FOOTER_IMG_PATH).toString('base64')}`
  : null;

/**
 * Generates the exact "ancy loveeeee — PLATE DECORATION" PDF invoice buffer in memory.
 * Never persisted to the database — only structured order data is stored.
 */
function generateInvoicePdfBuffer(order) {
  const doc = new jsPDF();
  const green = [11, 59, 36]; // #0B3B24
  const gold = [201, 154, 59]; // #C99A3B
  const dark = [20, 24, 22];
  const muted = [90, 96, 92];

  // Top Banner Image (from ancy_loveeeeee_invoice_final.docx)
  if (headerBase64) {
    doc.addImage(headerBase64, 'JPEG', 0, 0, 210, 50);
  } else {
    doc.setFillColor(...green);
    doc.rect(0, 0, 210, 4, 'F');
    doc.setTextColor(...green);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('ancy loveeeee — PLATE DECORATION', 105, 22, { align: 'center' });
  }

  // Phone Bar + INVOICE Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...green);
  doc.text('81246 58853   |   63856 45625', 105, 53.5, { align: 'center' });

  doc.setFillColor(...green);
  doc.rect(16, 56, 178, 8, 'F');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text('I  N  V  O  I  C  E', 105, 61.5, { align: 'center' });

  // Metadata Box
  const metaY = 67;
  doc.setDrawColor(210, 214, 212);
  doc.setLineWidth(0.3);
  doc.rect(16, metaY, 178, 24);
  doc.line(16, metaY + 8, 194, metaY + 8);
  doc.line(16, metaY + 16, 194, metaY + 16);
  doc.line(110, metaY, 110, metaY + 16);

  const formattedDate = order.payment_date
    ? String(order.payment_date).slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...green);
  doc.text('Invoice No. :', 19, metaY + 5.5);
  doc.text('Date :', 113, metaY + 5.5);
  doc.text('Bill To :', 19, metaY + 13.5);
  doc.text('Phone :', 113, metaY + 13.5);
  doc.text('Address :', 19, metaY + 21.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...dark);
  doc.text(String(order.invoice_no || ''), 43, metaY + 5.5);
  doc.text(formattedDate, 126, metaY + 5.5);
  doc.text(String(order.customer_name || 'Customer').slice(0, 32), 36, metaY + 13.5);
  doc.text(String(order.customer_whatsapp || ''), 128, metaY + 13.5);
  doc.text(String(order.address || '—').slice(0, 78), 38, metaY + 21.5);

  // Table Header
  let y = 96;
  doc.setFillColor(...green);
  doc.rect(16, y, 178, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('S.NO', 20, y + 6);
  doc.text('ITEM / DESCRIPTION', 34, y + 6);
  doc.text('QTY', 132, y + 6, { align: 'right' });
  doc.text('PRICE (Rs.)', 162, y + 6, { align: 'right' });
  doc.text('AMOUNT (Rs.)', 191, y + 6, { align: 'right' });

  y += 9;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...dark);

  const items = Array.isArray(order.items) ? order.items : [];
  const totalRows = Math.max(10, items.length);
  for (let idx = 0; idx < totalRows; idx++) {
    const item = items[idx];
    doc.setDrawColor(225, 228, 226);
    doc.rect(16, y, 178, 8);
    doc.setTextColor(...muted);
    doc.text(String(idx + 1), 20, y + 5.5);
    if (item) {
      doc.setTextColor(...dark);
      doc.text(String(item.name || 'Doll Item').slice(0, 46), 34, y + 5.5);
      doc.text(String(item.qty || 1), 132, y + 5.5, { align: 'right' });
      doc.text(Number(item.unit_price || 0).toLocaleString('en-IN'), 162, y + 5.5, { align: 'right' });
      doc.text(Number(item.line_total || 0).toLocaleString('en-IN'), 191, y + 5.5, { align: 'right' });
    }
    y += 8;
  }

  // Terms & Totals Section
  y += 5;
  const boxTop = y;
  doc.setDrawColor(210, 214, 212);
  doc.rect(16, boxTop, 110, 44);
  doc.rect(126, boxTop, 68, 44);

  // Left: Terms & Conditions
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...green);
  doc.text('TERMS & CONDITIONS:', 19, boxTop + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...muted);
  doc.setFontSize(7.2);
  doc.text('• Goods once sold will not be taken back.', 19, boxTop + 10.5);
  doc.text('• Refund is available only if you provide an unboxing video of the', 19, boxTop + 15);
  doc.text('  product at the time of delivery.', 19, boxTop + 19);
  doc.text('• The unboxing video must be recorded from the moment the', 19, boxTop + 23.5);
  doc.text('  package is opened, without any cuts or pauses.', 19, boxTop + 27.5);
  doc.text('• No video footage = No refund. This policy is strictly followed.', 19, boxTop + 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...green);
  doc.text('Thank You!', 19, boxTop + 40.5);

  // Right: Totals
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...muted);
  doc.text('Sub Total :', 128, boxTop + 7);
  doc.setTextColor(...dark);
  doc.text(`Rs. ${Number(order.subtotal || 0).toLocaleString('en-IN')}`, 191, boxTop + 7, { align: 'right' });

  doc.setTextColor(...muted);
  doc.text('Discount :', 128, boxTop + 14);
  doc.setTextColor(...dark);
  doc.text(`Rs. ${Number(order.discount || 0).toLocaleString('en-IN')}`, 191, boxTop + 14, { align: 'right' });

  doc.setDrawColor(...gold);
  doc.line(124, boxTop + 17.5, 194, boxTop + 17.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...green);
  doc.text('Grand Total :', 128, boxTop + 23.5);
  doc.text(`Rs. ${Number(order.total_amount || 0).toLocaleString('en-IN')}`, 191, boxTop + 23.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text(`Paid (${order.payment_method || 'UPI'}):`, 128, boxTop + 29.5);
  doc.setTextColor(...dark);
  doc.text(`Rs. ${Number(order.amount_paid || 0).toLocaleString('en-IN')}`, 191, boxTop + 29.5, { align: 'right' });

  if (Number(order.balance || 0) > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(220, 60, 40);
    doc.text('Balance Due :', 128, boxTop + 34.5);
    doc.text(`Rs. ${Number(order.balance || 0).toLocaleString('en-IN')}`, 191, boxTop + 34.5, { align: 'right' });
  }

  // Bottom Footer Banner Image (from ancy_loveeeeee_invoice_final.docx)
  if (footerBase64) {
    doc.addImage(footerBase64, 'JPEG', 0, 272, 210, 25);
  } else {
    doc.setFillColor(...gold);
    doc.rect(0, 289, 210, 1.5, 'F');
    doc.setFillColor(...green);
    doc.rect(0, 290.5, 210, 6.5, 'F');
  }

  return Buffer.from(doc.output('arraybuffer'));
}

module.exports = { generateInvoicePdfBuffer };
