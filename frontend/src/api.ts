import type {
  AdminUser,
  AnalyticsData,
  CrmSettings,
  DollItem,
  Order,
  WhatsAppLog,
  WhatsAppSession,
} from './types';

const DEFAULT_PROD_API =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? 'https://ancy-loveeee-crm-2gao.onrender.com'
    : '';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_PROD_API).replace(/\/$/, '');

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('dollshop_token');
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (res.status === 401 && !url.includes('/api/admin/login')) {
    localStorage.removeItem('dollshop_admin');
    localStorage.removeItem('dollshop_token');
    window.dispatchEvent(new CustomEvent('dollshop:unauthorized'));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  login: (adminId: string, password: string) =>
    request<{ ok: boolean; token: string; admin: AdminUser }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ adminId, password }),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }).catch(() => ({ ok: true })),

  getSettings: () => request<CrmSettings>('/api/settings'),

  getDolls: () => request<DollItem[]>('/api/dolls'),

  createDoll: (payload: Partial<DollItem>) =>
    request<DollItem>('/api/dolls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDoll: (id: number, payload: Partial<DollItem>) =>
    request<DollItem>(`/api/dolls/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteDoll: (id: number) =>
    request<{ ok: boolean }>(`/api/dolls/${id}`, {
      method: 'DELETE',
    }),

  getOrders: () => request<Order[]>('/api/orders'),

  createOrder: (payload: Record<string, unknown>) =>
    request<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOrder: (id: number, payload: Record<string, unknown>) =>
    request<Order>(`/api/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteOrder: (id: number) =>
    request<{ ok: boolean }>(`/api/orders/${id}`, {
      method: 'DELETE',
    }),

  sendOrderWhatsapp: (id: number) =>
    request<{ ok: boolean; order: Order }>(`/api/orders/${id}/send-whatsapp`, {
      method: 'POST',
    }),

  sendAllOrdersWhatsapp: () =>
    request<{ ok: boolean; sentCount: number; failedCount: number }>('/api/orders/send-all-whatsapp', {
      method: 'POST',
    }),

  getWhatsappStatus: () => request<WhatsAppSession>('/api/whatsapp/status'),

  generateWhatsappQr: () =>
    request<WhatsAppSession>('/api/whatsapp/qr', { method: 'POST' }),

  disconnectWhatsapp: () =>
    request<WhatsAppSession>('/api/whatsapp/disconnect', { method: 'POST' }),

  sendWhatsappTest: (phone: string, message: string) =>
    request<{ ok: boolean; log: WhatsAppLog }>('/api/whatsapp/test', {
      method: 'POST',
      body: JSON.stringify({ phone, message }),
    }),

  getWhatsappLogs: () => request<WhatsAppLog[]>('/api/whatsapp/logs'),

  getAnalytics: () => request<AnalyticsData>('/api/analytics'),
};
