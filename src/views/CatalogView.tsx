import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../api';
import type { DollItem } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface CatalogViewProps {
  dolls: DollItem[];
  onRefresh: () => Promise<void>;
}

export const CatalogView: React.FC<CatalogViewProps> = ({ dolls, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Plush & Rag Dolls');
  const [price, setPrice] = useState('1500');
  const [stockQty, setStockQty] = useState('10');
  const [edition, setEdition] = useState('Standard');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingDoll, setDeletingDoll] = useState<DollItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(dolls.map((d) => d.category));
    return ['All', ...Array.from(set)];
  }, [dolls]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dolls.filter((d) => {
      const matchQ =
        !q || d.name.toLowerCase().includes(q) || d.sku.toLowerCase().includes(q);
      const matchC = categoryFilter === 'All' || d.category === categoryFilter;
      return matchQ && matchC;
    });
  }, [dolls, search, categoryFilter]);

  const handleAddDoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await api.createDoll({
        sku: sku.trim() || undefined,
        name,
        category,
        price: Number(price || 0),
        stock_qty: Number(stockQty || 0),
        edition,
      });
      await onRefresh();
      setModalOpen(false);
      setName('');
      setSku('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add doll.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDoll) return;
    setDeleting(true);
    try {
      await api.deleteDoll(deletingDoll.id);
      await onRefresh();
      setDeletingDoll(null);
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
            placeholder="Search doll name or SKU..."
            className="glass-input w-full rounded-full py-2 pl-10 pr-4 text-sm outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#0F0F11] outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F0F11] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Doll</span>
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-[26px] p-4 sm:p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/80 text-xs font-medium text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">SKU</th>
                <th className="pb-3 pr-4">Doll Name</th>
                <th className="pb-3 pr-4">Category</th>
                <th className="pb-3 pr-4">Edition</th>
                <th className="pb-3 pr-4">Price</th>
                <th className="pb-3 pr-4">Stock</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {filtered.map((d) => {
                const stockStatus =
                  d.stock_qty === 0
                    ? 'Out of Stock'
                    : d.stock_qty <= 5
                    ? 'Low Stock'
                    : 'In Stock';
                return (
                  <tr key={d.id}>
                    <td className="py-3 pr-4 font-mono text-xs text-[#7D7D84]">{d.sku}</td>
                    <td className="py-3 pr-4 font-medium text-[#0F0F11]">{d.name}</td>
                    <td className="py-3 pr-4 text-xs text-[#7D7D84]">{d.category}</td>
                    <td className="py-3 pr-4 text-xs text-[#7D7D84]">{d.edition}</td>
                    <td className="py-3 pr-4 text-xs font-semibold text-[#0F0F11]">
                      ₹{d.price.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium text-[#0F0F11]">
                      {d.stock_qty} units
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={stockStatus} />
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeletingDoll(d)}
                        title="Remove Doll"
                        className="rounded-full p-1.5 text-[#7D7D84] hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs">
          <div className="glass-panel w-full max-w-md rounded-[28px] p-6">
            <div className="flex items-center justify-between border-b border-white/80 pb-4">
              <h3 className="text-lg font-medium text-[#0F0F11]">Add Doll to Catalog</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="glass-inner rounded-full p-1.5 text-[#7D7D84]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddDoll} className="mt-4 space-y-4 text-sm">
              {formError && (
                <div className="rounded-2xl bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700">
                  {formError}
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Doll Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Lavender Velvet Bear"
                  className="glass-input w-full rounded-full px-4 py-2 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#55555C]">SKU</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="DOLL-PLU-009"
                    className="glass-input w-full rounded-full px-4 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Edition</label>
                  <input
                    type="text"
                    value={edition}
                    onChange={(e) => setEdition(e.target.value)}
                    className="glass-input w-full rounded-full px-4 py-2 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="glass-input w-full rounded-full px-4 py-2 outline-none"
                >
                  <option value="Porcelain & Collectible">Porcelain & Collectible</option>
                  <option value="Plush & Rag Dolls">Plush & Rag Dolls</option>
                  <option value="Custom Gift Hampers">Custom Gift Hampers</option>
                  <option value="Dollhouse & Accessories">Dollhouse & Accessories</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="glass-input w-full rounded-full px-4 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="glass-input w-full rounded-full px-4 py-2 outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#7D7D84]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#0F0F11] px-5 py-2 text-xs font-semibold text-white"
                >
                  {saving ? 'Saving...' : 'Add Doll'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingDoll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs">
          <div className="glass-panel animate-modal-pop w-full max-w-md rounded-[28px] p-6">
            <h3 className="text-lg font-medium text-[#0F0F11]">Remove Doll from Catalog</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#55555C]">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-[#0F0F11]">{deletingDoll.name}</span> (
              {deletingDoll.sku})?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingDoll(null)}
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
                {deleting ? 'Removing...' : 'Remove Doll'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
