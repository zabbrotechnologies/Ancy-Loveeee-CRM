import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  IndianRupee,
  CheckCircle2,
  Clock,
  Sparkles,
  Send,
  ArrowUpRight,
} from 'lucide-react';
import type { AnalyticsData, DollItem, NavSection, Order } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface DashboardViewProps {
  analytics: AnalyticsData | null;
  orders: Order[];
  dolls: DollItem[];
  onNavigate: (section: NavSection) => void;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  analytics,
  orders,
  dolls,
  onNavigate,
}) => {
  const [timeframe, setTimeframe] = useState<'Week' | 'Month' | 'Quarter'>('Month');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [quickQuery, setQuickQuery] = useState('');

  const totalOrders = analytics?.total_orders ?? orders.length;
  const monthlySales = analytics?.monthly_revenue ?? 0;
  const completedOrders = analytics?.completed_orders ?? 0;
  const pendingCount = analytics?.balance_due_orders ?? 0;
  const collectionRate = totalOrders > 0 ? (analytics?.collection_rate ?? 0) : 0;
  const lowStockCount = analytics?.low_stock_dolls ?? dolls.filter((d) => d.stock_qty <= 5).length;
  const hasData = totalOrders > 0;

  // Build real chart dataset from actual orders
  const dataset = useMemo(() => {
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const quarterLabels = ['Q1', 'Q2', 'Q3', 'Q4'];

    let labels = monthLabels;
    let revenue = new Array(labels.length).fill(0);
    let collected = new Array(labels.length).fill(0);

    if (timeframe === 'Week') {
      labels = weekLabels;
      revenue = new Array(7).fill(0);
      collected = new Array(7).fill(0);
      for (const o of orders) {
        if (!o.payment_date) continue;
        const d = new Date(`${o.payment_date}T00:00:00`);
        if (Number.isNaN(d.getTime())) continue;
        const dayIdx = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
        revenue[dayIdx] += o.total_amount;
        collected[dayIdx] += o.amount_paid;
      }
    } else if (timeframe === 'Quarter') {
      labels = quarterLabels;
      revenue = new Array(4).fill(0);
      collected = new Array(4).fill(0);
      for (const o of orders) {
        const m = Number(String(o.payment_date).slice(5, 7)) - 1;
        if (Number.isNaN(m) || m < 0 || m > 11) continue;
        const qIdx = Math.min(3, Math.max(0, Math.floor(m / 3)));
        revenue[qIdx] += o.total_amount;
        collected[qIdx] += o.amount_paid;
      }
    } else {
      for (const o of orders) {
        const m = Number(String(o.payment_date).slice(5, 7)) - 1;
        if (m >= 0 && m < labels.length) {
          revenue[m] += o.total_amount;
          collected[m] += o.amount_paid;
        }
      }
    }

    const totalRev = revenue.reduce((a, b) => a + b, 0);
    const avgNum = Math.round(totalRev / labels.length);
    const maxIdx = revenue.reduce((best, val, idx) => (val > revenue[best] ? idx : best), 0);

    return {
      labels,
      revenue,
      collected,
      avg: `Avg ₹${avgNum.toLocaleString('en-IN')}`,
      defaultIdx: maxIdx,
    };
  }, [orders, timeframe]);

  const activeIdx =
    hoveredIdx !== null && hoveredIdx < dataset.labels.length ? hoveredIdx : dataset.defaultIdx;

  const { revPath, revArea, colPath, colArea, revPts, avgY } = useMemo(() => {
    const w = 620;
    const h = 190;
    const padX = 22;
    const padTop = 20;
    const padBot = 16;
    const maxRaw = Math.max(...dataset.revenue);
    const maxVal = maxRaw > 0 ? maxRaw * 1.15 : 100;

    const toPt = (val: number, i: number, len: number) => {
      const x = padX + (i / Math.max(1, len - 1)) * (w - padX * 2);
      const y = maxRaw === 0 ? h - padBot : padTop + (1 - val / maxVal) * (h - padTop - padBot);
      return { x, y };
    };

    const rPts = dataset.revenue.map((v, i) => toPt(v, i, dataset.revenue.length));
    const cPts = dataset.collected.map((v, i) => toPt(v, i, dataset.collected.length));

    const rP = buildSmoothPath(rPts);
    const cP = buildSmoothPath(cPts);
    const rA = `${rP} L ${rPts[rPts.length - 1].x} ${h} L ${rPts[0].x} ${h} Z`;
    const cA = `${cP} L ${cPts[cPts.length - 1].x} ${h} L ${cPts[0].x} ${h} Z`;

    const avgVal = dataset.revenue.reduce((a, b) => a + b, 0) / dataset.revenue.length;
    const aY = maxRaw === 0 ? h - padBot : padTop + (1 - avgVal / maxVal) * (h - padTop - padBot);

    return { revPath: rP, revArea: rA, colPath: cP, colArea: cA, revPts: rPts, avgY: aY };
  }, [dataset]);


  const smartPicks = [
    {
      title: `${pendingCount} order(s) have pending balance due`,
      subtitle: 'Review customer payment status & invoices',
      cta: 'Review',
      target: 'customers' as NavSection,
    },
    {
      title: `${lowStockCount} doll(s) running low in stock`,
      subtitle: 'Restock popular editions before weekend rush',
      cta: 'Catalog',
      target: 'catalog' as NavSection,
    },
    {
      title: 'Create new doll invoice & gift receipt',
      subtitle: 'Instant POS checkout with WhatsApp dispatch',
      cta: 'New Bill',
      target: 'billing' as NavSection,
    },
  ];

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) {
      onNavigate('billing');
      return;
    }
    if (q.includes('doll') || q.includes('stock') || q.includes('catalog')) {
      onNavigate('catalog');
    } else if (q.includes('pay') || q.includes('history')) {
      onNavigate('payments');
    } else if (q.includes('bill') || q.includes('invoice')) {
      onNavigate('billing');
    } else {
      onNavigate('customers');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top 4-Column KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Total Orders */}
        <div className="glass-panel glass-card-hover animate-card-reveal stagger-1 rounded-[26px] p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.04] text-[#0F0F11]">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <span className="text-[13px] font-medium text-[#7D7D84]">Total Orders</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="tabular-nums text-[32px] font-medium leading-none tracking-[-0.02em] text-[#0F0F11]">
              {totalOrders.toLocaleString('en-IN')}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                hasData ? 'bg-[#2FB872]/15 text-[#1E8F57]' : 'bg-black/[0.05] text-[#7D7D84]'
              }`}
            >
              {hasData ? `${totalOrders} active` : '0%'}
            </span>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-center text-[10px] font-semibold text-[#7D7D84]">
              <span>{hasData ? '100%' : '0%'}</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi1Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={hasData ? '#2FB872' : '#000'} stopOpacity={hasData ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={hasData ? '#2FB872' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,8 30,12 C40,16 50,6 60,10 C70,14 80,4 90,8 C100,12 110,20 120,16'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={hasData ? '#2FB872' : '#0F0F11'}
                strokeOpacity={hasData ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,8 30,12 C40,16 50,6 60,10 C70,14 80,4 90,8 C100,12 110,20 120,16 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi1Grad)"
              />
            </svg>
          </div>
        </div>

        {/* KPI 2: Monthly Sales */}
        <div className="glass-panel glass-card-hover animate-card-reveal stagger-2 rounded-[26px] p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.04] text-[#0F0F11]">
              <IndianRupee className="h-4 w-4" />
            </div>
            <span className="text-[13px] font-medium text-[#7D7D84]">Monthly Sales</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="tabular-nums text-[32px] font-medium leading-none tracking-[-0.02em] text-[#0F0F11]">
              ₹{monthlySales.toLocaleString('en-IN')}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                monthlySales > 0 ? 'bg-[#2FB872]/15 text-[#1E8F57]' : 'bg-black/[0.05] text-[#7D7D84]'
              }`}
            >
              {monthlySales > 0 ? 'Live' : '0%'}
            </span>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-end pr-6 text-[10px] font-semibold text-[#7D7D84]">
              <span>{monthlySales > 0 ? `${collectionRate}%` : '0%'}</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi2Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={monthlySales > 0 ? '#2FB872' : '#000'} stopOpacity={monthlySales > 0 ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={monthlySales > 0 ? '#2FB872' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={monthlySales > 0
                  ? 'M0,30 C8,26 16,18 24,14 C32,10 40,4 48,8 C56,12 64,2 72,6 C80,10 88,18 96,14 C104,10 112,20 120,18'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={monthlySales > 0 ? '#2FB872' : '#0F0F11'}
                strokeOpacity={monthlySales > 0 ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={monthlySales > 0
                  ? 'M0,30 C8,26 16,18 24,14 C32,10 40,4 48,8 C56,12 64,2 72,6 C80,10 88,18 96,14 C104,10 112,20 120,18 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi2Grad)"
              />
            </svg>
          </div>
        </div>

        {/* KPI 3: Completed Orders */}
        <div className="glass-panel glass-card-hover animate-card-reveal stagger-3 rounded-[26px] p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.04] text-[#0F0F11]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <span className="text-[13px] font-medium text-[#7D7D84]">Completed</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="tabular-nums text-[32px] font-medium leading-none tracking-[-0.02em] text-[#0F0F11]">
              {completedOrders}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                completedOrders > 0 ? 'bg-[#2FB872]/15 text-[#1E8F57]' : 'bg-black/[0.05] text-[#7D7D84]'
              }`}
            >
              {collectionRate}%
            </span>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-center pl-10 text-[10px] font-semibold text-[#7D7D84]">
              <span>{collectionRate}%</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi3Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={completedOrders > 0 ? '#2FB872' : '#000'} stopOpacity={completedOrders > 0 ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={completedOrders > 0 ? '#2FB872' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={completedOrders > 0
                  ? 'M0,20 C12,16 20,10 32,14 C40,18 44,26 52,20 C60,14 70,6 80,10 C92,14 104,8 120,12'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={completedOrders > 0 ? '#2FB872' : '#0F0F11'}
                strokeOpacity={completedOrders > 0 ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={completedOrders > 0
                  ? 'M0,20 C12,16 20,10 32,14 C40,18 44,26 52,20 C60,14 70,6 80,10 C92,14 104,8 120,12 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi3Grad)"
              />
            </svg>
          </div>
        </div>

        {/* KPI 4: Balance Due */}
        <div className="glass-panel glass-card-hover animate-card-reveal stagger-4 rounded-[26px] p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.04] text-[#0F0F11]">
              <Clock className="h-4 w-4" />
            </div>
            <span className="text-[13px] font-medium text-[#7D7D84]">Balance Due</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="tabular-nums text-[32px] font-medium leading-none tracking-[-0.02em] text-[#0F0F11]">
              {pendingCount}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                (analytics?.pending_receivables ?? 0) > 0
                  ? 'bg-[#FFC5B5]/30 text-[#FF501E]'
                  : 'bg-black/[0.05] text-[#7D7D84]'
              }`}
            >
              ₹{(analytics?.pending_receivables ?? 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-center text-[10px] font-semibold text-[#7D7D84]">
              <span>{lowStockCount} low stock</span>
            </div>
            <svg viewBox="0 0 120 32" className="h-8 w-full overflow-visible">
              <defs>
                <linearGradient id="kpi4Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={hasData ? '#F0643C' : '#000'} stopOpacity={hasData ? 0.18 : 0.06} />
                  <stop offset="100%" stopColor={hasData ? '#F0643C' : '#000'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,20 30,16 C40,12 50,8 60,12 C70,16 80,10 90,14 C100,18 110,10 120,8'
                  : 'M0,28 L120,28'}
                fill="none"
                stroke={hasData ? '#F0643C' : '#0F0F11'}
                strokeOpacity={hasData ? 1 : 0.1}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={hasData
                  ? 'M0,28 C10,24 20,20 30,16 C40,12 50,8 60,12 C70,16 80,10 90,14 C100,18 110,10 120,8 L120,32 L0,32 Z'
                  : 'M0,28 L120,28 L120,32 L0,32 Z'}
                fill="url(#kpi4Grad)"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Middle Row: Smooth Dual Area Chart + Boutique Smart Picks */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left 7 cols: Dual Spline Area Chart */}
        <div className="glass-panel animate-card-reveal stagger-2 rounded-[28px] p-6 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-medium text-[#0F0F11]">Sales vs. Collections</h2>
              <div className="mt-1.5 flex items-center gap-4 text-xs font-medium text-[#55555C]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F0643C]" />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#A99EEB]" />
                  Collected
                </span>
              </div>
            </div>

            <div className="inline-flex rounded-full bg-black/[0.04] p-1">
              {(['Week', 'Month', 'Quarter'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setTimeframe(tab);
                    setHoveredIdx(null);
                  }}
                  className={`pill-press rounded-full px-3.5 py-1 text-xs font-medium transition-all ${
                    timeframe === tab
                      ? 'bg-white text-[#0F0F11] shadow-xs'
                      : 'text-[#7D7D84] hover:text-[#0F0F11]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-5">
            <svg viewBox="0 0 620 205" className="h-52 w-full overflow-visible">
              <defs>
                <linearGradient id="coralArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F0643C" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#F0643C" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="lavenderArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#A99EEB" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#A99EEB" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              <line
                x1="16"
                y1={avgY}
                x2="604"
                y2={avgY}
                stroke="rgba(15, 15, 17, 0.14)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />

              <g transform={`translate(10, ${avgY - 11})`}>
                <rect width="74" height="22" rx="11" fill="#0F0F11" />
                <text
                  x="37"
                  y="14"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="600"
                >
                  {dataset.avg}
                </text>
              </g>

              <path d={colArea} fill="url(#lavenderArea)" />
              <path
                key={`col-${timeframe}-${orders.length}`}
                d={colPath}
                fill="none"
                stroke="#A99EEB"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="animate-spline"
              />

              <path d={revArea} fill="url(#coralArea)" />
              <path
                key={`rev-${timeframe}-${orders.length}`}
                d={revPath}
                fill="none"
                stroke="#F0643C"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="animate-spline"
              />

              {hasData &&
                revPts.map((pt, i) => {
                  const isSelected = i === activeIdx;
                  return (
                    <g
                      key={i}
                      onMouseEnter={() => setHoveredIdx(i)}
                      className="cursor-pointer"
                    >
                      <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                      {isSelected && (
                        <>
                          <circle cx={pt.x} cy={pt.y} r="7" fill="#F0643C" fillOpacity="0.2" />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="4.5"
                            fill="#FFFFFF"
                            stroke="#F0643C"
                            strokeWidth="2.5"
                          />
                          <g
                            transform={`translate(${Math.min(Math.max(pt.x - 44, 10), 510)}, ${Math.max(pt.y - 48, 2)})`}
                          >
                            <rect
                              width="96"
                              height="38"
                              rx="14"
                              fill="rgba(255,255,255,0.95)"
                              stroke="rgba(15,15,17,0.06)"
                            />
                            <text
                              x="48"
                              y="16"
                              textAnchor="middle"
                              fill="#0F0F11"
                              fontSize="11"
                              fontWeight="600"
                            >
                              ₹{dataset.revenue[i].toLocaleString('en-IN')}
                            </text>
                            <text
                              x="48"
                              y="30"
                              textAnchor="middle"
                              fill="#7D7D84"
                              fontSize="9.5"
                            >
                              {dataset.labels[i]} 2026
                            </text>
                          </g>
                        </>
                      )}
                    </g>
                  );
                })}
            </svg>

            <div className="mt-1 flex items-center justify-between px-3 text-[11px] font-medium text-[#7D7D84]">
              {dataset.labels.map((lbl, i) => (
                <button
                  key={lbl}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onClick={() => setHoveredIdx(i)}
                  className={`rounded-full px-2.5 py-0.5 transition-colors ${
                    hasData && i === activeIdx
                      ? 'bg-[#FFC5B5]/40 font-semibold text-[#F0643C]'
                      : 'hover:text-[#0F0F11]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Boutique Smart Picks */}
        <div className="glass-panel animate-card-reveal stagger-3 flex flex-col justify-between rounded-[28px] p-6 xl:col-span-5">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F0F11] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <h2 className="text-lg font-medium text-[#0F0F11]">Boutique Smart Picks</h2>
            </div>

            <div className="mt-5 space-y-3">
              {smartPicks.map((pick) => (
                <div
                  key={pick.title}
                  className="glass-inner glass-card-hover flex items-center justify-between gap-3 rounded-[20px] px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#0F0F11]">
                      {pick.title}
                    </p>
                    <p className="truncate text-[11px] text-[#7D7D84]">{pick.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(pick.target)}
                    className="pill-press shrink-0 rounded-full bg-black/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#0F0F11] hover:bg-[#0F0F11] hover:text-white"
                  >
                    {pick.cta}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleQuickSubmit}
            className="mt-4 flex items-center gap-2 rounded-full bg-black/[0.04] p-1.5 pl-4"
          >
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Jump to bills, dolls, or customers..."
              className="w-full bg-transparent text-xs text-[#0F0F11] placeholder-[#7D7D84] outline-none"
            />
            <button
              type="submit"
              aria-label="Quick jump"
              className="pill-press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0643C] text-white hover:opacity-90"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Row: Recent Doll Orders */}
      <div className="glass-panel animate-card-reveal stagger-4 rounded-[28px] p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-medium text-[#0F0F11]">Recent Doll Orders</h2>
            <p className="text-xs text-[#7D7D84]">Latest boutique invoices and payment status</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="glass-inner pill-press inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-medium text-[#0F0F11] hover:bg-white"
          >
            <span>View All</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/80 text-xs font-medium text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">Customer</th>
                <th className="pb-3 pr-4">Dolls Purchased</th>
                <th className="pb-3 pr-4">Total</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {orders.slice(0, 5).map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-white/45">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-[#0F0F11]">{row.customer_name}</p>
                    <p className="text-xs text-[#7D7D84]">{row.customer_whatsapp}</p>
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#55555C]">{row.doll_summary}</td>
                  <td className="tabular-nums py-3 pr-4 text-xs font-semibold text-[#0F0F11]">
                    ₹{row.total_amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-[#7D7D84]">
                    No orders recorded yet. Create a new bill in POS &amp; Billing to see live metrics.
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
