import React, { useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  X,
  User,
  ShoppingBag,
  CreditCard,
  Activity,
} from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface CustomersViewProps {
  orders: Order[];
  globalSearch: string;
  onRefresh: () => Promise<void>;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  orders,
  globalSearch,
  onRefresh,
}) => {
  const [search, setSearch] = useState(globalSearch);
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [markingPaidId, setMarkingPaidId] = useState<number | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [profileTab, setProfileTab] = useState<'overview' | 'items' | 'billing' | 'activity'>('overview');

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editForm, setEditForm] = useState<Partial<Order>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const orderTypes = useMemo(() => {
    const set = new Set(orders.map((o) => o.order_type));
    return ['All', ...Array.from(set)];
  }, [orders]);

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const matchesQ =
        !effectiveSearch ||
        o.customer_name.toLowerCase().includes(effectiveSearch) ||
        o.customer_whatsapp.toLowerCase().includes(effectiveSearch) ||
        o.invoice_no.toLowerCase().includes(effectiveSearch) ||
        o.doll_summary.toLowerCase().includes(effectiveSearch) ||
        (o.address || '').toLowerCase().includes(effectiveSearch);
      const matchesType = typeFilter === 'All' || o.order_type === typeFilter;
      const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
      return matchesQ && matchesType && matchesStatus;
    });
  }, [orders, effectiveSearch, typeFilter, statusFilter]);

  const openEdit = (order: Order) => {
    setEditingOrder(order);
    setEditForm({
      customer_name: order.customer_name,
      customer_whatsapp: order.customer_whatsapp,
      amount_paid: order.amount_paid,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingEdit(true);
    try {
      await api.updateOrder(editingOrder.id, editForm);
      await onRefresh();
      setEditingOrder(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleMarkPaid = async (order: Order) => {
    setMarkingPaidId(order.id);
    try {
      await api.updateOrder(order.id, { amount_paid: order.total_amount });
      await onRefresh();
    } finally {
      setMarkingPaidId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingOrder) return;
    setDeleting(true);
    try {
      await api.deleteOrder(deletingOrder.id);
      await onRefresh();
      setDeletingOrder(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-panel flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D7D84]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, phone, or invoice no..."
            className="glass-input w-full rounded-full py-2 pl-10 pr-4 text-sm outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by order type"
            className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#0F0F11] outline-none"
          >
            {orderTypes.map((t) => (
              <option key={t} value={t}>
                {t === 'All' ? 'All Order Types' : t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
            aria-label="Filter by status"
            className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#0F0F11] outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Balance Due">Balance Due</option>
            <option value="Due Soon">Due Soon</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>
      </div>

      <div className="glass-panel rounded-[26px] p-4 sm:p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/80 text-xs font-medium text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">Customer</th>
                <th className="pb-3 pr-4">Address</th>
                <th className="pb-3 pr-4">Dolls Purchased</th>
                <th className="pb-3 pr-4">Order Type</th>
                <th className="pb-3 pr-4">Payment</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Payment</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {filtered.map((o) => {
                const initials = o.customer_name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <tr key={o.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F0F11] text-xs font-semibold text-white">
                          {initials}
                        </div>
                        <div>
                          <p className="font-medium text-[#0F0F11]">{o.customer_name}</p>
                          <p className="text-xs text-[#7D7D84]">
                            {o.invoice_no} · {o.customer_whatsapp}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[200px] py-3 pr-4 text-xs text-[#55555C]">
                      {o.address || '-'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#55555C]">{o.doll_summary}</td>
                    <td className="py-3 pr-4 text-xs text-[#7D7D84]">{o.order_type}</td>
                    <td className="py-3 pr-4 text-xs">
                      <p className="font-semibold text-[#0F0F11]">
                        Paid ₹{o.amount_paid.toLocaleString('en-IN')}
                      </p>
                      <p className={o.balance > 0 ? 'text-[#FF501E]' : 'text-[#1E8F57]'}>
                        {o.balance > 0 ? `Bal ₹${o.balance.toLocaleString('en-IN')}` : 'Settled'}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="py-3 pr-4">
                      {o.balance > 0 ? (
                        <button
                          type="button"
                          disabled={markingPaidId === o.id}
                          onClick={() => handleMarkPaid(o)}
                          className="pill-press inline-flex items-center gap-1 rounded-full bg-[#2FB872]/15 px-3 py-1 text-[11px] font-semibold text-[#1E8F57] transition-colors hover:bg-[#2FB872] hover:text-white disabled:opacity-50"
                        >
                          {markingPaidId === o.id ? 'Saving...' : 'Paid'}
                        </button>
                      ) : (
                        <span className="text-xs text-[#7D7D84]">-</span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(o);
                            setProfileTab('overview');
                          }}
                          title="View Order Profile"
                          className="rounded-full p-1.5 text-[#7D7D84] hover:bg-white/80 hover:text-[#0F0F11]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(o)}
                          title="Edit Order"
                          className="rounded-full p-1.5 text-[#7D7D84] hover:bg-white/80 hover:text-[#0F0F11]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingOrder(o)}
                          title="Delete Order"
                          className="rounded-full p-1.5 text-[#7D7D84] hover:bg-red-500/10 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#7D7D84]">
                    No customer orders match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs">
          <div className="glass-panel w-full max-w-2xl rounded-[28px] p-6">
            <div className="flex items-center justify-between border-b border-white/80 pb-4">
              <div>
                <h3 className="text-lg font-medium text-[#0F0F11]">
                  {selectedOrder.customer_name}
                </h3>
                <p className="text-xs text-[#7D7D84]">
                  {selectedOrder.invoice_no} · {selectedOrder.order_type}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="glass-inner rounded-full p-1.5 text-[#7D7D84] hover:text-[#0F0F11]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { id: 'overview', label: 'Overview', icon: User },
                { id: 'items', label: 'Dolls Purchased', icon: ShoppingBag },
                { id: 'billing', label: 'Billing & Payments', icon: CreditCard },
                { id: 'activity', label: 'Activity', icon: Activity },
              ].map((t) => {
                const Icon = t.icon;
                const active = profileTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProfileTab(t.id as typeof profileTab)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                      active
                        ? 'bg-[#0F0F11] text-white'
                        : 'glass-inner text-[#7D7D84] hover:text-[#0F0F11]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 text-sm">
              {profileTab === 'overview' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Customer WhatsApp</p>
                    <p className="mt-0.5 font-medium">{selectedOrder.customer_whatsapp}</p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Email</p>
                    <p className="mt-0.5 font-medium">{selectedOrder.email || '—'}</p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Address</p>
                    <p className="mt-0.5 font-medium">{selectedOrder.address || '—'}</p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Gift Wrap</p>
                    <p className="mt-0.5 font-medium">
                      {selectedOrder.gift_wrap
                        ? `Yes${selectedOrder.gift_message ? ` ("${selectedOrder.gift_message}")` : ''}`
                        : 'No'}
                    </p>
                  </div>
                </div>
              )}

              {profileTab === 'items' && (
                <div className="space-y-2">
                  {selectedOrder.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="glass-inner flex items-center justify-between rounded-2xl px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#0F0F11]">{it.name}</p>
                        <p className="text-[#7D7D84]">
                          {it.sku} · Qty {it.qty} × ₹{it.unit_price.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <p className="font-semibold">₹{it.line_total.toLocaleString('en-IN')}</p>
                    </div>
                  ))}
                </div>
              )}

              {profileTab === 'billing' && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Subtotal</p>
                    <p className="font-medium">₹{selectedOrder.subtotal.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Discount</p>
                    <p className="font-medium">₹{selectedOrder.discount.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Total</p>
                    <p className="font-semibold">₹{selectedOrder.total_amount.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Amount Paid</p>
                    <p className="font-semibold text-[#1E8F57]">
                      ₹{selectedOrder.amount_paid.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Balance</p>
                    <p className="font-semibold text-[#FF501E]">
                      ₹{selectedOrder.balance.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="glass-inner rounded-2xl p-3.5">
                    <p className="text-xs text-[#7D7D84]">Method</p>
                    <p className="font-medium">{selectedOrder.payment_method}</p>
                  </div>
                </div>
              )}

              {profileTab === 'activity' && (
                <div className="glass-inner rounded-2xl p-4 text-xs">
                  <span className="font-semibold">Invoice Receipt:</span>{' '}
                  {selectedOrder.whatsapp_sent ? 'Dispatched via WhatsApp' : 'Recorded locally'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs">
          <div className="glass-panel w-full max-w-lg rounded-[28px] p-6">
            <div className="flex items-center justify-between border-b border-white/80 pb-4">
              <h3 className="text-lg font-medium text-[#0F0F11]">Edit Customer Order</h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="glass-inner rounded-full p-1.5 text-[#7D7D84]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                  Customer Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.customer_name || ''}
                  onChange={(e) => setEditForm({ ...editForm, customer_name: e.target.value })}
                  className="glass-input w-full rounded-full px-4 py-2 outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">WhatsApp</label>
                <input
                  type="text"
                  required
                  value={editForm.customer_whatsapp || ''}
                  onChange={(e) =>
                    setEditForm({ ...editForm, customer_whatsapp: e.target.value })
                  }
                  className="glass-input w-full rounded-full px-4 py-2 outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                  Amount Paid (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editForm.amount_paid ?? 0}
                  onChange={(e) =>
                    setEditForm({ ...editForm, amount_paid: Number(e.target.value) })
                  }
                  className="glass-input w-full rounded-full px-4 py-2 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#7D7D84]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-full bg-[#0F0F11] px-5 py-2 text-xs font-semibold text-white"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deletingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs">
          <div className="glass-panel w-full max-w-md rounded-[28px] p-6">
            <h3 className="text-lg font-medium text-[#0F0F11]">Delete Order Record</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#55555C]">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-[#0F0F11]">{deletingOrder.invoice_no}</span> for{' '}
              {deletingOrder.customer_name}?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingOrder(null)}
                className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#7D7D84]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {deleting ? 'Deleting...' : 'Delete Order'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
