import React, { useMemo, useState } from 'react';
import { Download, TrendingUp, ShoppingBag, IndianRupee, Wallet } from 'lucide-react';
import type { AnalyticsData, Order } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface ReportsViewProps {
  analytics: AnalyticsData | null;
  orders: Order[];
}

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'all';

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  daily: 'Daily (Today)',
  weekly: 'Weekly (Last 7 Days)',
  monthly: 'Monthly (This Month)',
  all: 'All Time',
};

export const ReportsView: React.FC<ReportsViewProps> = ({ orders }) => {
  const [period, setPeriod] = useState<ReportPeriod>('daily');

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const filteredOrders = useMemo(() => {
    if (period === 'all') return orders;
    if (period === 'daily') {
      return orders.filter((o) => String(o.payment_date).slice(0, 10) === todayStr);
    }
    if (period === 'monthly') {
      return orders.filter((o) => String(o.payment_date).startsWith(currentMonthStr));
    }
    // weekly: last 7 days inclusive
    const weekAgo = new Date();
    weekAgo.setHours(0, 0, 0, 0);
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoStr = weekAgo.toISOString().slice(0, 10);
    return orders.filter((o) => String(o.payment_date).slice(0, 10) >= weekAgoStr);
  }, [orders, period, todayStr, currentMonthStr]);

  const summary = useMemo(() => {
    const totalOrders = filteredOrders.length;
    const sales = filteredOrders.reduce((s, o) => s + Number(o.amount_paid || 0), 0);
    const receivables = filteredOrders.reduce((s, o) => s + Number(o.balance || 0), 0);
    const collectionRate =
      sales + receivables > 0 ? Math.round((sales / (sales + receivables)) * 100) : 0;

    const typeMap: Record<string, { order_type: string; count: number; revenue: number }> = {};
    const methodMap: Record<string, { method: string; count: number; amount: number }> = {};

    for (const r of filteredOrders) {
      const t = r.order_type || 'Walk-in Retail';
      if (!typeMap[t]) typeMap[t] = { order_type: t, count: 0, revenue: 0 };
      typeMap[t].count += 1;
      typeMap[t].revenue += Number(r.amount_paid || 0);

      const m = r.payment_method || 'UPI';
      if (!methodMap[m]) methodMap[m] = { method: m, count: 0, amount: 0 };
      methodMap[m].count += 1;
      methodMap[m].amount += Number(r.amount_paid || 0);
    }

    return {
      totalOrders,
      sales,
      receivables,
      collectionRate,
      orderTypes: Object.values(typeMap),
      paymentMethods: Object.values(methodMap),
    };
  }, [filteredOrders]);

  const handleExportCsv = () => {
    const headers = [
      'Invoice No',
      'Customer Name',
      'WhatsApp',
      'Dolls Purchased',
      'Order Type',
      'Total Amount',
      'Amount Paid',
      'Balance',
      'Payment Method',
      'Payment Date',
      'Status',
    ];
    const rows = filteredOrders.map((o) => [
      o.invoice_no,
      o.customer_name,
      o.customer_whatsapp,
      o.doll_summary,
      o.order_type,
      o.total_amount,
      o.amount_paid,
      o.balance,
      o.payment_method,
      o.payment_date,
      o.status,
    ]);

    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dollshop-${period}-report-${todayStr}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header with Period Switcher & CSV Export */}
      <div className="glass-panel flex flex-col justify-between gap-4 rounded-[26px] p-5 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-medium text-[#0F0F11]">
            DollShop Sales &amp; Financial Summary
          </h2>
          <p className="text-xs text-[#7D7D84]">
            Showing <span className="font-semibold text-[#0F0F11]">{PERIOD_LABELS[period]}</span>{' '}
            orders, collections, and payment distribution
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full bg-black/[0.04] p-1">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`pill-press rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  period === tab.id
                    ? 'bg-white text-[#0F0F11] shadow-xs'
                    : 'text-[#7D7D84] hover:text-[#0F0F11]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="pill-press inline-flex items-center gap-2 rounded-full bg-[#0F0F11] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Period KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel glass-card-hover rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#7D7D84]">
            <span>Orders ({period === 'all' ? 'Total' : period})</span>
            <ShoppingBag className="h-4 w-4 text-[#0F0F11]" />
          </div>
          <p className="tabular-nums mt-2.5 text-3xl font-medium text-[#0F0F11]">
            {summary.totalOrders}
          </p>
        </div>
        <div className="glass-panel glass-card-hover rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#7D7D84]">
            <span>Sales Revenue</span>
            <IndianRupee className="h-4 w-4 text-[#1E8F57]" />
          </div>
          <p className="tabular-nums mt-2.5 text-3xl font-medium text-[#0F0F11]">
            ₹{summary.sales.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="glass-panel glass-card-hover rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#7D7D84]">
            <span>Pending Receivables</span>
            <Wallet className="h-4 w-4 text-[#FF501E]" />
          </div>
          <p className="tabular-nums mt-2.5 text-3xl font-medium text-[#0F0F11]">
            ₹{summary.receivables.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="glass-panel glass-card-hover rounded-[24px] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#7D7D84]">
            <span>Collection Rate</span>
            <TrendingUp className="h-4 w-4 text-[#F0643C]" />
          </div>
          <p className="tabular-nums mt-2.5 text-3xl font-medium text-[#0F0F11]">
            {summary.collectionRate}%
          </p>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel rounded-[26px] p-5">
          <h3 className="mb-4 text-lg font-medium text-[#0F0F11]">Order Type Breakdown</h3>
          {summary.orderTypes.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#7D7D84]">
              No orders recorded for {PERIOD_LABELS[period].toLowerCase()}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {summary.orderTypes.map((item) => (
                <div
                  key={item.order_type}
                  className="glass-inner flex items-center justify-between rounded-[18px] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0F0F11]">{item.order_type}</p>
                    <p className="text-[#7D7D84]">{item.count} order(s)</p>
                  </div>
                  <p className="tabular-nums font-semibold text-[#0F0F11]">
                    ₹{item.revenue.toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-[26px] p-5">
          <h3 className="mb-4 text-lg font-medium text-[#0F0F11]">Payment Method Distribution</h3>
          {summary.paymentMethods.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#7D7D84]">
              No transactions recorded for {PERIOD_LABELS[period].toLowerCase()}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {summary.paymentMethods.map((item) => (
                <div
                  key={item.method}
                  className="glass-inner flex items-center justify-between rounded-[18px] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0F0F11]">{item.method}</p>
                    <p className="text-[#7D7D84]">{item.count} transaction(s)</p>
                  </div>
                  <p className="tabular-nums font-semibold text-[#0F0F11]">
                    ₹{item.amount.toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Period Transactions List */}
      <div className="glass-panel rounded-[26px] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-medium text-[#0F0F11]">
            {PERIOD_LABELS[period]} Transactions
          </h3>
          <span className="text-xs font-medium text-[#7D7D84]">
            {filteredOrders.length} record(s)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/80 text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">Invoice</th>
                <th className="pb-3 pr-4">Customer</th>
                <th className="pb-3 pr-4">Items</th>
                <th className="pb-3 pr-4">Paid</th>
                <th className="pb-3 pr-4">Balance</th>
                <th className="pb-3 pr-4">Date</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="transition-colors hover:bg-white/45">
                  <td className="py-3 pr-4 font-mono font-medium text-[#0F0F11]">{o.invoice_no}</td>
                  <td className="py-3 pr-4 font-medium text-[#0F0F11]">{o.customer_name}</td>
                  <td className="py-3 pr-4 text-[#55555C]">{o.doll_summary}</td>
                  <td className="tabular-nums py-3 pr-4 font-semibold text-[#0F0F11]">
                    ₹{o.amount_paid.toLocaleString('en-IN')}
                  </td>
                  <td className="tabular-nums py-3 pr-4 text-[#7D7D84]">
                    ₹{o.balance.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pr-4 text-[#7D7D84]">{o.payment_date}</td>
                  <td className="py-3">
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#7D7D84]">
                    No bills found for {PERIOD_LABELS[period].toLowerCase()}.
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
