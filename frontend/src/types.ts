export type NavSection =
  | 'dashboard'
  | 'billing'
  | 'bills'
  | 'customers'
  | 'catalog'
  | 'payments'
  | 'reports'
  | 'whatsapp';

export type OrderStatus = 'Completed' | 'Balance Due' | 'Due Soon' | 'Overdue';

export interface DollItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock_qty: number;
  edition: string;
  created_at?: string;
}

export interface OrderLineItem {
  doll_id: number;
  sku: string;
  name: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id: number;
  invoice_no: string;
  customer_name: string;
  customer_whatsapp: string;
  email: string;
  address: string;
  items: OrderLineItem[];
  doll_summary: string;
  order_type: string;
  gift_wrap: boolean;
  gift_message: string;
  subtotal: number;
  discount: number;
  tax_amount: number;
  total_amount: number;
  amount_paid: number;
  balance: number;
  payment_method: string;
  payment_date: string;
  followup_date: string;
  whatsapp_sent: boolean;
  reminder_sent: boolean;
  reminder_sent_at: string | null;
  days_remaining: number;
  status: OrderStatus;
  created_at: string;
}

export interface WhatsAppSession {
  id: number;
  status: 'disconnected' | 'qr_pending' | 'connected';
  phone_number: string | null;
  qr_data: string | null;
  anti_ban_mode: boolean;
  last_connected_at: string | null;
  updated_at: string;
  error?: string | null;
}

export interface WhatsAppLog {
  id: number;
  order_id: number | null;
  type: 'receipt' | 'payment_reminder' | 'test';
  phone: string;
  message: string;
  status: 'sent' | 'blocked' | 'failed';
  created_at: string;
}

export interface AnalyticsData {
  total_orders: number;
  completed_orders: number;
  balance_due_orders: number;
  low_stock_dolls: number;
  monthly_revenue: number;
  total_revenue: number;
  pending_receivables: number;
  collection_rate: number;
  order_type_breakdown: { order_type: string; count: number; revenue: number }[];
  payment_method_breakdown: { method: string; count: number; amount: number }[];
}

export interface CrmSettings {
  shop_name: string;
  shop_phone: string;
  shop_email: string;
  shop_address: string;
  currency_symbol: string;
  categories: string[];
}

export interface AdminUser {
  id: string;
  name: string;
  role: string;
}
