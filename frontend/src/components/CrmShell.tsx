import React, { useRef, useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  Users,
  Package,
  CreditCard,
  BarChart3,
  MessageSquare,
  LogOut,
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import type { AdminUser, NavSection, Order } from '../types';

interface CrmShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onExitCrm: () => void;
  admin: AdminUser;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  dueOrders: Order[];
  children: React.ReactNode;
}

const MAIN_NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'billing', label: 'POS & Billing', icon: Receipt },
  { id: 'bills', label: 'Saved Bills', icon: Receipt },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'catalog', label: 'Doll Catalog', icon: Package },
];

const SYSTEM_NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'payments', label: 'Payment History', icon: CreditCard },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'whatsapp', label: 'WhatsApp Settings', icon: MessageSquare },
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  billing: 'POS & Billing',
  bills: 'Saved Bills',
  customers: 'Customers',
  catalog: 'Doll Catalog',
  payments: 'Payment History',
  reports: 'Reports & Analytics',
  whatsapp: 'WhatsApp Settings',
};

const SWIPE_ORDER: NavSection[] = [
  'dashboard',
  'billing',
  'bills',
  'customers',
  'catalog',
  'payments',
  'reports',
  'whatsapp',
];

export const CrmShell: React.FC<CrmShellProps> = ({
  activeSection,
  onNavigate,
  onExitCrm,
  admin,
  globalSearch,
  onGlobalSearchChange,
  dueOrders,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleSwipeStart = (e: React.PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest('input, textarea, select, button, a, .overflow-x-auto') ||
      (e.pointerType === 'mouse' && e.button !== 0)
    ) {
      swipeStartRef.current = null;
      return;
    }
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleSwipeEnd = (e: React.PointerEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    const idx = SWIPE_ORDER.indexOf(activeSection);
    if (idx === -1) return;
    if (dx < 0 && idx < SWIPE_ORDER.length - 1) {
      onNavigate(SWIPE_ORDER[idx + 1]);
    } else if (dx > 0 && idx > 0) {
      onNavigate(SWIPE_ORDER[idx - 1]);
    }
  };

  const handleNavClick = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const renderNavButton = (item: (typeof MAIN_NAV_ITEMS)[number]) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavClick(item.id)}
        title={collapsed ? item.label : undefined}
        className={`pill-press flex w-full items-center justify-between rounded-full px-3.5 py-2.5 text-[13px] font-medium ${
          isActive
            ? 'bg-[#0F0F11] text-white'
            : 'text-[#7D7D84] hover:bg-white/75 hover:text-[#0F0F11]'
        }`}
      >
        <span className="flex items-center gap-2.5 overflow-hidden">
          <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isActive ? 'scale-105' : ''}`} />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </span>
      </button>
    );
  };

  return (
    <div className="ambient-canvas flex min-h-screen w-full overflow-x-hidden text-[#0F0F11] lg:h-screen lg:overflow-hidden">
      {/* Animated Ambient Peach / Coral / Lavender Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="ambient-orb-1 absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full opacity-75 blur-[90px]"
          style={{ background: 'radial-gradient(circle, rgba(247,192,168,0.95) 0%, rgba(248,214,198,0.45) 55%, transparent 75%)' }}
        />
        <div
          className="ambient-orb-2 absolute -bottom-28 right-0 h-[520px] w-[520px] rounded-full opacity-65 blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(247,192,168,0.85) 0%, rgba(169,158,235,0.28) 55%, transparent 78%)' }}
        />
      </div>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Floating Glass Left Sidebar */}
      <aside
        className={`no-print glass-panel fixed inset-y-3 left-3 z-50 flex flex-col rounded-[32px] transition-all duration-200 lg:static lg:my-4 lg:ml-4 lg:h-[calc(100vh-2rem)] lg:shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-[115%] lg:translate-x-0'
        } ${collapsed ? 'w-[78px]' : 'w-[273px]'}`}
      >
        <div className="flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <img
              src="/logo.jpg"
              alt="Ancy Loveeee CRM"
              className="h-9 w-9 shrink-0 rounded-2xl border border-white object-cover"
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#0F0F11]">Ancy Loveeee</p>
                <p className="truncate text-[11px] font-medium text-[#7D7D84]">Billing CRM</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-full p-1.5 text-[#7D7D84] hover:bg-white/70 hover:text-[#0F0F11] lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-full p-1.5 text-[#7D7D84] hover:bg-white/70 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pill Search inside Sidebar */}
        {!collapsed && (
          <form
            className="px-4 pb-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (globalSearch.trim()) onNavigate('customers');
            }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D7D84]" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Search customer (Enter)..."
                className="glass-input w-full rounded-full py-2 pl-9 pr-3 text-xs outline-none transition-all"
              />
            </div>
          </form>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-2" aria-label="CRM Navigation">
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#7D7D84]">
                Main
              </p>
            )}
            {MAIN_NAV_ITEMS.map(renderNavButton)}
          </div>

          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#7D7D84]">
                Finance &amp; Channel
              </p>
            )}
            {SYSTEM_NAV_ITEMS.map(renderNavButton)}
          </div>
        </nav>

        {/* Peach-tinted Quick Action Card */}
        {!collapsed && (
          <div className="mx-3 mb-3 rounded-[22px] border border-white/80 bg-[#FFC5B5]/25 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F0F11]">
              <Sparkles className="h-3.5 w-3.5 text-[#F0643C]" />
              <span>Quick POS</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#55555C]">
              Create a doll invoice and send instant WhatsApp receipt.
            </p>
            <button
              type="button"
              onClick={() => handleNavClick('billing')}
              className="mt-2.5 w-full rounded-full bg-[#0F0F11] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              New Doll Bill
            </button>
          </div>
        )}

        <div className="border-t border-white/70 p-3">
          <button
            type="button"
            onClick={onExitCrm}
            title={collapsed ? 'Exit CRM' : undefined}
            className="flex w-full items-center gap-2.5 rounded-full px-3.5 py-2 text-[13px] font-medium text-[#7D7D84] transition-colors hover:bg-red-500/10 hover:text-red-600"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Exit CRM</span>}
          </button>
        </div>
      </aside>

      {/* Independently Scrollable Main Content Segment */}
      <div className="apple-scroll relative z-10 flex min-w-0 flex-1 flex-col px-3 pb-6 pt-3 sm:px-6 sm:pt-4 lg:h-screen lg:overflow-y-auto">
        {/* Floating Header */}
        <header className="no-print mb-5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="glass-inner rounded-full p-2 text-[#0F0F11] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#7D7D84]">
                <span>Ancy Loveeee CRM</span>
                <span>/</span>
                <span className="truncate text-[#0F0F11]">{SECTION_TITLES[activeSection]}</span>
              </div>
              <h1 className="truncate text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#0F0F11] sm:text-[36px]">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="glass-inner relative rounded-full p-2.5 text-[#0F0F11] transition-colors hover:bg-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {dueOrders.length > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F0643C]" />
                )}
              </button>

              {notifOpen && (
                <div className="glass-panel animate-modal-pop absolute right-0 z-40 mt-2 w-72 rounded-[22px] p-3.5 shadow-[0_12px_40px_-12px_rgba(15,15,17,0.18)]">
                  <div className="mb-2 flex items-center justify-between border-b border-white/80 pb-2">
                    <span className="text-xs font-semibold text-[#0F0F11]">
                      Balance Due ({dueOrders.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate('customers');
                      }}
                      className="text-xs font-semibold text-[#F0643C] hover:underline"
                    >
                      View Orders
                    </button>
                  </div>
                  {dueOrders.length === 0 ? (
                    <p className="py-3 text-center text-xs text-[#7D7D84]">
                      No pending balances right now.
                    </p>
                  ) : (
                    <ul className="max-h-56 space-y-2 overflow-y-auto">
                      {dueOrders.slice(0, 5).map((o) => (
                        <li key={o.id} className="glass-inner rounded-2xl p-2.5 text-xs">
                          <p className="font-semibold text-[#0F0F11]">{o.customer_name}</p>
                          <p className="text-[#7D7D84]">
                            {o.invoice_no} · Bal ₹{o.balance.toLocaleString('en-IN')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Admin Profile Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="glass-inner flex items-center gap-2 rounded-full px-3 py-1.5 text-sm transition-colors hover:bg-white"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0F0F11] text-white">
                  <UserCheck className="h-3.5 w-3.5" />
                </div>
                <span className="hidden text-xs font-medium text-[#0F0F11] sm:inline">
                  {admin.name}
                </span>
              </button>

              {profileOpen && (
                <div className="glass-panel animate-modal-pop absolute right-0 z-40 mt-2 w-56 rounded-[22px] p-3.5 shadow-[0_12px_40px_-12px_rgba(15,15,17,0.18)]">
                  <div className="border-b border-white/80 pb-2.5">
                    <p className="text-xs font-semibold text-[#0F0F11]">{admin.name}</p>
                    <p className="truncate text-[11px] text-[#7D7D84]">{admin.id}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onExitCrm}
                    className="mt-2 flex w-full items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Exit CRM</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          onPointerDown={handleSwipeStart}
          onPointerUp={handleSwipeEnd}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          className="mx-auto w-full max-w-[1600px] flex-1 touch-pan-y"
        >
          {children}
        </main>
      </div>
    </div>
  );
};
