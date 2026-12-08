import React, { useMemo, useState } from 'react';
import {
  Send,
  CheckCircle2,
  Search,
  AlertTriangle,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api';
import type { NavSection, Order, WhatsAppSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface BillsViewProps {
  orders: Order[];
  whatsappSession: WhatsAppSession | null;
  onRefresh: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const BillsView: React.FC<BillsViewProps> = ({
  orders,
  whatsappSession,
  onRefresh,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isConnected = whatsappSession?.status === 'connected';
  const unsentOrders = useMemo(() => orders.filter((o) => !o.whatsapp_sent), [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.invoice_no.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_whatsapp.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const handleSendSingle = async (order: Order) => {
    setFeedback(null);
    if (!isConnected) {
      setFeedback({
        type: 'error',
        text: 'WhatsApp is not connected. Please link WhatsApp in WhatsApp Settings first.',
      });
      return;
    }
    setSendingId(order.id);
    try {
      await api.sendOrderWhatsapp(order.id);
      await onRefresh();
      setFeedback({
        type: 'success',
        text: `Invoice ${order.invoice_no} sent to ${order.customer_name} via WhatsApp.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send WhatsApp invoice.',
      });
    } finally {
      setSendingId(null);
    }
  };

  const handleSendAll = async () => {
    setFeedback(null);
    if (!isConnected) {
      setFeedback({
        type: 'error',
        text: 'WhatsApp is not connected. Please link WhatsApp in WhatsApp Settings first.',
      });
      return;
    }
    if (unsentOrders.length === 0) return;

    setSendingAll(true);
    try {
      const res = await api.sendAllOrdersWhatsapp();
      await onRefresh();
      setFeedback({
        type: res.failedCount > 0 ? 'error' : 'success',
        text:
          res.failedCount > 0
            ? `Sent ${res.sentCount} bill(s), ${res.failedCount} failed. Check WhatsApp Settings logs.`
            : `All ${res.sentCount} pending bill(s) sent via WhatsApp!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send pending bills.',
      });
    } finally {
      setSendingAll(false);
    }
  };

  return (
    <div className="space-y-5">
      {!isConnected && (
        <div className="glass-panel flex flex-col justify-between gap-3 rounded-[24px] border-[#FFC5B5] bg-[#FFC5B5]/20 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF501E]" />
            <div>
              <p className="text-sm font-semibold text-[#0F0F11]">
                WhatsApp Disconnected — Saved Bills Ready to Send
              </p>
              <p className="text-xs text-[#55555C]">
                All bills created are saved here. Connect WhatsApp to send individual bills or click Send All.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('whatsapp')}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0F0F11] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            <span>Connect WhatsApp</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          role="alert"
          className={`glass-panel rounded-[20px] px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-[#2FB872]/15 text-[#1E8F57]'
              : 'bg-red-500/10 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Top Action Bar with Send All */}
      <div className="glass-panel flex flex-col justify-between gap-3 rounded-[26px] p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D7D84]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bills by invoice no, customer name, or WhatsApp..."
            className="glass-input w-full rounded-full py-2.5 pl-10 pr-4 text-sm outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-[#55555C]">
            {unsentOrders.length} unsent · {orders.length} total
          </span>
          <button
            type="button"
            disabled={sendingAll || unsentOrders.length === 0}
            onClick={handleSendAll}
            className="pill-press inline-flex items-center gap-2 rounded-full bg-[#2FB872] px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-black/15 disabled:text-[#7D7D84]"
          >
            {sendingAll ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {sendingAll
                ? 'Sending...'
                : `Send All${unsentOrders.length > 0 ? ` (${unsentOrders.length})` : ''}`}
            </span>
          </button>
        </div>
      </div>

      {/* Saved Bills Table */}
      <div className="glass-panel rounded-[28px] p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-black/5 text-xs font-medium text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">Invoice</th>
                <th className="pb-3 pr-4">Customer</th>
                <th className="pb-3 pr-4">Items</th>
                <th className="pb-3 pr-4">Amount</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Date</th>
                <th className="pb-3 text-right">WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {filtered.map((o) => {
                const isSending = sendingId === o.id;
                return (
                  <tr key={o.id} className="transition-colors hover:bg-white/40">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-[#F0643C]" />
                        <span className="font-mono text-xs font-semibold text-[#0F0F11]">
                          {o.invoice_no}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="text-sm font-medium text-[#0F0F11]">{o.customer_name}</p>
                      <p className="text-xs text-[#7D7D84]">{o.customer_whatsapp}</p>
                    </td>
                    <td className="max-w-xs truncate py-3 pr-4 text-xs text-[#55555C]">
                      {o.doll_summary}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="text-xs font-semibold text-[#0F0F11]">
                        ₹{o.total_amount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-[#7D7D84]">
                        Paid ₹{o.amount_paid.toLocaleString('en-IN')}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#55555C]">{o.payment_date}</td>
                    <td className="py-3 text-right">
                      {o.whatsapp_sent ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex cursor-default items-center gap-1.5 rounded-full bg-black/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[#7D7D84]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Sent</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isSending || sendingAll}
                          onClick={() => handleSendSingle(o)}
                          className="pill-press inline-flex items-center gap-1.5 rounded-full bg-[#2FB872] px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                        >
                          {isSending ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>{isSending ? 'Sending...' : 'Send'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#7D7D84]">
                    No saved bills found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
