import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type {
  AdminUser,
  AnalyticsData,
  DollItem,
  NavSection,
  Order,
  WhatsAppLog,
  WhatsAppSession,
} from './types';
import { LoginPage } from './components/LoginPage';
import { CrmShell } from './components/CrmShell';
import { DashboardView } from './views/DashboardView';
import { BillingView } from './views/BillingView';
import { BillsView } from './views/BillsView';
import { CustomersView } from './views/CustomersView';
import { CatalogView } from './views/CatalogView';
import { PaymentsView } from './views/PaymentsView';
import { ReportsView } from './views/ReportsView';
import { WhatsAppSettingsView } from './views/WhatsAppSettingsView';

export function App() {
  const [admin, setAdmin] = useState<AdminUser | null>(() => {
    try {
      const saved = localStorage.getItem('dollshop_admin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [dolls, setDolls] = useState<DollItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [whatsappSession, setWhatsappSession] = useState<WhatsAppSession | null>(null);
  const [whatsappLogs, setWhatsappLogs] = useState<WhatsAppLog[]>([]);

  const refreshAll = useCallback(async () => {
    const [ord, dll, ana, waStatus, waLogs] = await Promise.all([
      api.getOrders(),
      api.getDolls(),
      api.getAnalytics(),
      api.getWhatsappStatus(),
      api.getWhatsappLogs(),
    ]);
    setOrders(ord);
    setDolls(dll);
    setAnalytics(ana);
    setWhatsappSession(waStatus);
    setWhatsappLogs(waLogs);
  }, []);

  useEffect(() => {
    if (admin) {
      refreshAll().catch(() => {});
    }
  }, [admin, activeSection, refreshAll]);

  useEffect(() => {
    const onUnauthorized = () => setAdmin(null);
    window.addEventListener('dollshop:unauthorized', onUnauthorized);
    return () => window.removeEventListener('dollshop:unauthorized', onUnauthorized);
  }, []);

  const handleLoginSuccess = (adminUser: AdminUser, token: string) => {
    localStorage.setItem('dollshop_admin', JSON.stringify(adminUser));
    localStorage.setItem('dollshop_token', token);
    setAdmin(adminUser);
    setActiveSection('dashboard');
  };

  const handleExitCrm = () => {
    api.logout();
    localStorage.removeItem('dollshop_admin');
    localStorage.removeItem('dollshop_token');
    setAdmin(null);
  };

  if (!admin) {
    return <LoginPage onSuccess={handleLoginSuccess} />;
  }

  const dueOrders = orders.filter((o) => o.balance > 0);

  return (
    <CrmShell
      activeSection={activeSection}
      onNavigate={setActiveSection}
      onExitCrm={handleExitCrm}
      admin={admin}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      dueOrders={dueOrders}
    >
      <div key={activeSection} className="animate-view-enter">
        {activeSection === 'dashboard' && (
          <DashboardView
            analytics={analytics}
            orders={orders}
            dolls={dolls}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'billing' && (
          <BillingView
            dolls={dolls}
            whatsappSession={whatsappSession}
            onOrderCreated={async () => {
              await refreshAll();
            }}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'bills' && (
          <BillsView
            orders={orders}
            whatsappSession={whatsappSession}
            onRefresh={refreshAll}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'customers' && (
          <CustomersView
            orders={orders}
            globalSearch={globalSearch}
            onRefresh={refreshAll}
          />
        )}

        {activeSection === 'catalog' && (
          <CatalogView dolls={dolls} onRefresh={refreshAll} />
        )}

        {activeSection === 'payments' && <PaymentsView orders={orders} />}

        {activeSection === 'reports' && (
          <ReportsView analytics={analytics} orders={orders} />
        )}

        {activeSection === 'whatsapp' && (
          <WhatsAppSettingsView
            session={whatsappSession}
            logs={whatsappLogs}
            onRefresh={refreshAll}
          />
        )}
      </div>
    </CrmShell>
  );
}

export default App;
