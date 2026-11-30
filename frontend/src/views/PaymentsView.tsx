import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import type { Order } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface PaymentsViewProps {
  orders: Order[];
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({ orders }) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [sortAsc, setSortAsc] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((o) => {
      const matchesQ =
        !q ||
        o.invoice_no.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.doll_summary.toLowerCase().includes(q);
      const matchesMethod = methodFilter === 'All' || o.payment_method === methodFilter;
      return matchesQ && matchesMethod;
    });

    return [...list].sort((a, b) => {
      const diff = new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime();
      return sortAsc ? diff : -diff;
    });
  }, [orders, search, methodFilter, sortAsc]);

  return (
    <div className="space-y-4">
      <div className="glass-panel flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D7D84]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice number, customer, or doll..."
            className="glass-input w-full rounded-full py-2 pl-10 pr-4 text-sm outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="glass-inner rounded-full px-4 py-2 text-xs font-medium text-[#0F0F11] outline-none"
          >
            <option value="All">All Methods</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
          </select>

          <button
            type="button"
            onClick={() => setSortAsc((s) => !s)}
            className="glass-inner inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#0F0F11] hover:bg-white"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>{sortAsc ? 'Oldest First' : 'Newest First'}</span>
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-[26px] p-4 sm:p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/80 text-xs font-medium text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">Invoice No</th>
                <th className="pb-3 pr-4">Customer</th>
                <th className="pb-3 pr-4">Items</th>
                <th className="pb-3 pr-4">Method</th>
                <th className="pb-3 pr-4">Paid</th>
                <th className="pb-3 pr-4">Balance</th>
                <th className="pb-3 pr-4">Date</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 pr-4 font-mono text-xs font-medium text-[#0F0F11]">
                    {p.invoice_no}
                  </td>
                  <td className="py-3 pr-4 text-xs font-medium text-[#0F0F11]">
                    {p.customer_name}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#7D7D84]">{p.doll_summary}</td>
                  <td className="py-3 pr-4 text-xs text-[#0F0F11]">{p.payment_method}</td>
                  <td className="py-3 pr-4 text-xs font-semibold text-[#0F0F11]">
                    ₹{p.amount_paid.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#7D7D84]">
                    ₹{p.balance.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#7D7D84]">{p.payment_date}</td>
                  <td className="py-3">
                    <StatusBadge status={p.balance === 0 ? 'Settled' : 'Pending'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
