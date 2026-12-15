import React, { useMemo, useState } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Download,
  Send,
  MessageSquare,
  Gift,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../api';
import type { DollItem, NavSection, Order, OrderLineItem, WhatsAppSession } from '../types';

interface BillingViewProps {
  dolls: DollItem[];
  whatsappSession: WhatsAppSession | null;
  onOrderCreated: (order: Order) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const BillingView: React.FC<BillingViewProps> = ({
  dolls,
  whatsappSession,
  onOrderCreated,
  onNavigate,
}) => {
  const today = new Date().toISOString().slice(0, 10);

  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  const [dollRows, setDollRows] = useState<
    Array<{
      rowId: number;
      selectedDollId: number;
      othersName: string;
      othersPrice: string;
      qty: string;
    }>
  >(() => [
    {
      rowId: 1,
      selectedDollId: -1,
      othersName: '',
      othersPrice: '',
      qty: '1',
    },
  ]);

  const cart: OrderLineItem[] = useMemo(() => {
    const items: OrderLineItem[] = [];
    for (const row of dollRows) {
      const q = Math.max(1, Number(row.qty || 1));
      if (Number(row.selectedDollId) === -1) {
        const name = row.othersName.trim();
        const price = parseFloat(row.othersPrice);
        if (name && !isNaN(price) && price > 0) {
          items.push({
            doll_id: -row.rowId,
            sku: 'CUSTOM',
            name,
            qty: q,
            unit_price: price,
            line_total: q * price,
          });
        }
      } else {
        const doll = dolls.find((d) => d.id === Number(row.selectedDollId));
        if (doll) {
          items.push({
            doll_id: doll.id,
            sku: doll.sku,
            name: doll.name,
            qty: q,
            unit_price: doll.price,
            line_total: q * doll.price,
          });
        }
      }
    }
    return items;
  }, [dollRows, dolls]);
  const [orderType, setOrderType] = useState('Walk-in Retail');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');

  const [discount, setDiscount] = useState('0');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentDate] = useState(today);

  const [invoiceNo, setInvoiceNo] = useState(
    () => `DS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successOrder, setSuccessOrder] = useState<Order | null>(null);

  const isWhatsappConnected = whatsappSession?.status === 'connected';

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.line_total, 0),
    [cart]
  );

  const totalAmount = useMemo(
    () => Math.max(0, subtotal - Number(discount || 0)),
    [subtotal, discount]
  );

  const effectivePaid = amountPaid === '' ? totalAmount : Number(amountPaid || 0);
  const balance = Math.max(0, totalAmount - effectivePaid);

  const handleAddDoll = () => {
    setDollRows((prev) => {
      const maxId = prev.reduce((m, r) => Math.max(m, r.rowId), 0);
      return [
        ...prev,
        {
          rowId: maxId + 1,
          selectedDollId: -1,
          othersName: '',
          othersPrice: '',
          qty: '1',
        },
      ];
    });
  };

  const handleUpdateRow = (
    rowId: number,
    patch: Partial<{
      selectedDollId: number;
      othersName: string;
      othersPrice: string;
      qty: string;
    }>
  ) => {
    setDollRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const handleRemoveItem = (dollId: number) => {
    setDollRows((prev) =>
      prev.filter((r) => (Number(r.selectedDollId) === -1 ? -r.rowId !== dollId : r.selectedDollId !== dollId))
    );
  };

  const handleDownloadPdf = (record?: Order) => {
    const doc = new jsPDF();
    const green: [number, number, number] = [11, 59, 36];
    const gold: [number, number, number] = [201, 154, 59];
    const dark: [number, number, number] = [20, 24, 22];
    const muted: [number, number, number] = [90, 96, 92];

    const inv = record?.invoice_no || invoiceNo;
    const cName = record?.customer_name || customerName || 'Customer';
    const cPhone = record?.customer_whatsapp || customerWhatsapp || '';
    const cAddress = record?.address || address || '—';
    const pDate = (record?.payment_date || paymentDate).slice(0, 10);
    const lineItems = record?.items || cart;
    const sub = record?.subtotal ?? subtotal;
    const disc = record?.discount ?? Number(discount || 0);
    const tot = record?.total_amount ?? totalAmount;
    const paid = record?.amount_paid ?? effectivePaid;
    const bal = record?.balance ?? balance;
    const pMethod = record?.payment_method || paymentMethod;

    doc.setFillColor(...green);
    doc.rect(0, 0, 210, 4, 'F');
    doc.setFillColor(...gold);
    doc.rect(0, 4, 210, 1.5, 'F');

    doc.setTextColor(...green);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.text('ancy loveeeee', 18, 20);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...gold);
    doc.text('— PLATE DECORATION —', 18, 26);

    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text('Decorate with Love  |  Celebrate with Grace', 18, 32);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...green);
    doc.text('81246 58853  |  63856 45625', 192, 19, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...dark);
    doc.text('Madurai, Tamil Nadu', 192, 26, { align: 'right' });

    doc.setDrawColor(...gold);
    doc.setLineWidth(0.7);
    doc.line(16, 37, 194, 37);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...green);
    doc.text('INVOICE', 105, 46, { align: 'center' });

    const metaY = 51;
    doc.setDrawColor(210, 214, 212);
    doc.setLineWidth(0.3);
    doc.rect(16, metaY, 178, 24);
    doc.line(16, metaY + 8, 194, metaY + 8);
    doc.line(16, metaY + 16, 194, metaY + 16);
    doc.line(110, metaY, 110, metaY + 16);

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
    doc.text(inv, 43, metaY + 5.5);
    doc.text(pDate, 126, metaY + 5.5);
    doc.text(cName.slice(0, 32), 36, metaY + 13.5);
    doc.text(cPhone, 128, metaY + 13.5);
    doc.text(cAddress.slice(0, 78), 38, metaY + 21.5);

    let y = 82;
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

    lineItems.forEach((item, idx) => {
      doc.setDrawColor(225, 228, 226);
      doc.rect(16, y, 178, 8.5);
      doc.text(String(idx + 1), 20, y + 5.8);
      doc.text(String(item.name || 'Doll Item').slice(0, 46), 34, y + 5.8);
      doc.text(String(item.qty || 1), 132, y + 5.8, { align: 'right' });
      doc.text(Number(item.unit_price || 0).toLocaleString('en-IN'), 162, y + 5.8, { align: 'right' });
      doc.text(Number(item.line_total || 0).toLocaleString('en-IN'), 191, y + 5.8, { align: 'right' });
      y += 8.5;
    });

    // Anchor Terms & Totals at bottom above the footer banner
    const boxTop = Math.max(y + 6, 222);
    doc.setDrawColor(210, 214, 212);
    doc.rect(16, boxTop, 110, 44);
    doc.rect(126, boxTop, 68, 44);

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

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...muted);
    doc.text('Sub Total :', 128, boxTop + 7);
    doc.setTextColor(...dark);
    doc.text(`Rs. ${sub.toLocaleString('en-IN')}`, 191, boxTop + 7, { align: 'right' });

    doc.setTextColor(...muted);
    doc.text('Discount :', 128, boxTop + 14);
    doc.setTextColor(...dark);
    doc.text(`Rs. ${disc.toLocaleString('en-IN')}`, 191, boxTop + 14, { align: 'right' });

    doc.setDrawColor(...gold);
    doc.line(124, boxTop + 17.5, 194, boxTop + 17.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...green);
    doc.text('Grand Total :', 128, boxTop + 23.5);
    doc.text(`Rs. ${tot.toLocaleString('en-IN')}`, 191, boxTop + 23.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...muted);
    doc.text(`Paid (${pMethod}):`, 128, boxTop + 29.5);
    doc.setTextColor(...dark);
    doc.text(`Rs. ${paid.toLocaleString('en-IN')}`, 191, boxTop + 29.5, { align: 'right' });

    if (bal > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(220, 60, 40);
      doc.text('Balance Due :', 128, boxTop + 34.5);
      doc.text(`Rs. ${bal.toLocaleString('en-IN')}`, 191, boxTop + 34.5, { align: 'right' });
    }

    doc.setFillColor(...gold);
    doc.rect(0, 289, 210, 1.5, 'F');
    doc.setFillColor(...green);
    doc.rect(0, 290.5, 210, 6.5, 'F');

    doc.save(`${inv}-invoice.pdf`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessOrder(null);

    if (cart.length === 0) {
      setError('Add at least one doll item to the bill.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createOrder({
        invoice_no: invoiceNo,
        customer_name: customerName,
        customer_whatsapp: customerWhatsapp,
        email,
        address,
        items: cart,
        order_type: orderType,
        gift_wrap: giftWrap,
        gift_message: giftMessage,
        discount: Number(discount || 0),
        amount_paid: effectivePaid,
        payment_method: paymentMethod,
        payment_date: paymentDate,
        send_whatsapp: true,
      });

      setSuccessOrder(created);
      await onOrderCreated(created);
      setInvoiceNo(`DS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create doll bill.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {!isWhatsappConnected && (
        <div
          role="alert"
          className="glass-panel flex flex-col justify-between gap-3 rounded-[24px] border-[#FFC5B5] bg-[#FFC5B5]/20 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF501E]" />
            <div>
              <p className="text-sm font-semibold text-[#0F0F11]">
                WhatsApp Connection Required for Automated Invoice Dispatch
              </p>
              <p className="text-xs text-[#55555C]">
                Link your boutique WhatsApp session before generating and dispatching customer bills.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('whatsapp')}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0F0F11] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Connect WhatsApp</span>
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="glass-panel rounded-[20px] bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {successOrder && (
        <div className="glass-panel flex flex-col justify-between gap-3 rounded-[24px] bg-[#2FB872]/15 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1E8F57]" />
            <div>
              <p className="text-sm font-semibold text-[#0F0F11]">
                Invoice Created & Dispatched ({successOrder.invoice_no})
              </p>
              <p className="text-xs text-[#55555C]">
                {successOrder.customer_name}’s order was saved, stock updated, and WhatsApp receipt logged.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleDownloadPdf(successOrder)}
            className="glass-inner inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#0F0F11] hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Section A: Customer Information */}
        <section className="glass-panel rounded-[26px] p-5">
          <h2 className="border-b border-white/80 pb-3 text-lg font-medium text-[#0F0F11]">
            Section A — Customer Information
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Priya Sharma"
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                Customer WhatsApp *
              </label>
              <input
                type="tel"
                required
                value={customerWhatsapp}
                onChange={(e) => setCustomerWhatsapp(e.target.value)}
                placeholder="+91 98765 43210"
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@example.com"
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                Delivery / City Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Indiranagar, Bengaluru"
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section B: Doll Selection & Cart */}
        <section className="glass-panel rounded-[26px] p-5">
          <h2 className="border-b border-white/80 pb-3 text-lg font-medium text-[#0F0F11]">
            Section B — Doll Selection & Gift Options
          </h2>

          <div className="mt-4 space-y-3">
            {dollRows.map((row, idx) => (
              <div key={row.rowId} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  {idx === 0 && (
                    <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                      {Number(row.selectedDollId) === -1 ? 'Custom Doll Name *' : 'Select Doll from Catalog'}
                    </label>
                  )}
                  {Number(row.selectedDollId) === -1 ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Type custom doll name..."
                        value={row.othersName}
                        onChange={(e) => handleUpdateRow(row.rowId, { othersName: e.target.value })}
                        className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateRow(row.rowId, {
                            selectedDollId: dolls[0]?.id || 0,
                            othersName: '',
                            othersPrice: '',
                          })
                        }
                        className="glass-inner shrink-0 rounded-full px-3 py-2 text-xs font-medium text-[#55555C] hover:bg-white hover:text-[#0F0F11]"
                        title="Back to catalog list"
                      >
                        Catalog
                      </button>
                    </div>
                  ) : (
                    <select
                      value={row.selectedDollId}
                      onChange={(e) => handleUpdateRow(row.rowId, { selectedDollId: Number(e.target.value) })}
                      className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                    >
                      {dolls.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} — ₹{d.price.toLocaleString('en-IN')} ({d.stock_qty} in stock)
                        </option>
                      ))}
                      <option value={-1}>Others (type custom doll)</option>
                    </select>
                  )}
                </div>
                {Number(row.selectedDollId) === -1 && (
                  <div className="w-full sm:w-32">
                    {idx === 0 && (
                      <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                        Price (₹) *
                      </label>
                    )}
                    <input
                      type="number"
                      min="1"
                      placeholder="Price (₹)"
                      value={row.othersPrice}
                      onChange={(e) => handleUpdateRow(row.rowId, { othersPrice: e.target.value })}
                      className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                    />
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <div className="w-24">
                    {idx === 0 && (
                      <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Qty</label>
                    )}
                    <input
                      type="number"
                      min="1"
                      value={row.qty}
                      onChange={(e) => handleUpdateRow(row.rowId, { qty: e.target.value })}
                      className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                    />
                  </div>
                  {dollRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDollRows((prev) => prev.filter((r) => r.rowId !== row.rowId))}
                      className="glass-inner rounded-full p-2.5 text-[#7D7D84] hover:bg-red-500/10 hover:text-red-600"
                      title="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  {idx === 0 && (
                    <button
                      type="button"
                      onClick={handleAddDoll}
                      className="glass-inner inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-[#0F0F11] hover:bg-white"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Product</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="glass-inner mt-4 overflow-x-auto rounded-[20px]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-black/5 text-[#7D7D84]">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Doll Item</th>
                  <th className="px-4 py-3">Unit Price</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Line Total</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {cart.map((item) => (
                  <tr key={item.doll_id}>
                    <td className="px-4 py-3 font-mono text-[#7D7D84]">{item.sku}</td>
                    <td className="px-4 py-3 font-medium text-[#0F0F11]">{item.name}</td>
                    <td className="px-4 py-3">₹{item.unit_price.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">{item.qty}</td>
                    <td className="px-4 py-3 font-semibold">
                      ₹{item.line_total.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.doll_id)}
                        className="rounded-full p-1.5 text-[#7D7D84] hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {cart.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-[#7D7D84]">
                      No dolls added to the bill yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Order Type</label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              >
                <option value="Walk-in Retail">Walk-in Retail</option>
                <option value="Custom Gift Order">Custom Gift Order</option>
                <option value="Layaway / Pre-Order">Layaway / Pre-Order</option>
                <option value="Online Delivery">Online Delivery</option>
              </select>
            </div>

            <div className="flex flex-col justify-end">
              <label className="glass-inner inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium text-[#0F0F11]">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => setGiftWrap(e.target.checked)}
                  className="h-4 w-4 accent-[#F0643C]"
                />
                <Gift className="h-4 w-4 text-[#F0643C]" />
                <span>Include Complimentary Gift Wrap</span>
              </label>
            </div>
          </div>

          {giftWrap && (
            <div className="mt-3">
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                Gift Card Message
              </label>
              <input
                type="text"
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                placeholder="Write a custom gift note for the recipient..."
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>
          )}
        </section>

        {/* Section C: Payment Summary */}
        <section className="glass-panel rounded-[26px] p-5">
          <h2 className="border-b border-white/80 pb-3 text-lg font-medium text-[#0F0F11]">
            Section C — Billing & Payment
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Subtotal</label>
              <div className="glass-inner rounded-full px-4 py-2 text-sm font-medium">
                ₹{subtotal.toLocaleString('en-IN')}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Discount (₹)</label>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Total Payable</label>
              <div className="glass-inner rounded-full px-4 py-2 text-sm font-semibold text-[#0F0F11]">
                ₹{totalAmount.toLocaleString('en-IN')}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                Amount Paid (₹)
              </label>
              <input
                type="number"
                min="0"
                placeholder={String(totalAmount)}
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Balance Due</label>
              <div className="glass-inner rounded-full px-4 py-2 text-sm font-semibold text-[#FF501E]">
                ₹{balance.toLocaleString('en-IN')}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
              >
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>
        </section>

        {/* Section D: Invoice Generation */}
        <section className="glass-panel rounded-[26px] p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F0643C] text-white">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-medium text-[#0F0F11]">
                  Section D — Invoice Generation & WhatsApp Receipt
                </h2>
                <p className="text-xs text-[#7D7D84]">
                  Invoice No: <span className="font-semibold text-[#0F0F11]">{invoiceNo}</span> · Date:{' '}
                  {paymentDate}
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
                <div className="flex gap-2 sm:contents">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="glass-inner inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-[#0F0F11] hover:bg-white sm:flex-none sm:py-2"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf()}
                    className="glass-inner inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-[#0F0F11] hover:bg-white sm:flex-none sm:py-2"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PDF</span>
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F0643C] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 sm:w-auto sm:py-2.5 sm:text-xs"
                >
                  <Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span>{submitting ? 'Generating...' : 'Save Bill & Send WhatsApp Receipt'}</span>
                </button>
              </div>
          </div>
        </section>
      </form>
    </div>
  );
};
