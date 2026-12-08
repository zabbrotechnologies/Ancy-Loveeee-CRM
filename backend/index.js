require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const db = require('./db');
const whatsapp = require('./whatsapp');
const { generateInvoicePdfBuffer } = require('./invoicePdf');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  crypto
    .createHash('sha256')
    .update(`${process.env.ADMIN_ID || 'admin@dollshop.com'}:${process.env.ADMIN_PASSWORD || '123456'}`)
    .digest('hex');

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'https://www.ancylove.store',
  'https://ancylove.store',
  ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL] : []),
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()) : []),
]);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(
  '/api',
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        ALLOWED_ORIGINS.has(origin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:') ||
        origin.endsWith('.onrender.com') ||
        origin.endsWith('.vercel.app')
      ) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
  })
);
app.use(express.json({ limit: '512kb' }));

const revokedTokens = new Set();

// Signed stateless token helpers (persists until explicit logout)
function issueToken(adminId) {
  const payload = Buffer.from(
    JSON.stringify({ sub: adminId, exp: Date.now() + 1000 * 60 * 60 * 24 * 365 * 10 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || revokedTokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
  }
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
  }
  req.admin = decoded;
  req.token = token;
  return next();
}

function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const trimmed = phone.trim();
  return /^[+\d][\d\s-]{6,19}$/.test(trimmed);
}

// Login rate limiter (max 20 attempts per 15 min per IP)
const loginAttempts = new Map();
function loginRateLimiter(req, res, next) {
  const ip = req.ip || 'local';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const record = loginAttempts.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + windowMs;
  }
  record.count += 1;
  loginAttempts.set(ip, record);
  if (record.count > 20) {
    return res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
  }
  return next();
}

function getDaysRemaining(dateStr) {
  if (!dateStr) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getOrderStatus(order) {
  const balance = Number(order.balance || 0);
  const days = getDaysRemaining(order.followup_date);
  if (balance <= 0) return 'Completed';
  if (days < 0) return 'Overdue';
  if (days <= 3) return 'Due Soon';
  return 'Balance Due';
}

function containsDangerousMarkup(value) {
  if (typeof value !== 'string') return false;
  return /<\s*script|javascript:|on\w+\s*=/i.test(value);
}

// Public routes
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'dollshop-billing-crm' });
});

app.post('/api/admin/login', loginRateLimiter, (req, res) => {
  const { adminId, password } = req.body || {};

  if (
    typeof adminId !== 'string' ||
    typeof password !== 'string' ||
    !adminId.trim() ||
    !password
  ) {
    return res.status(400).json({ error: 'Admin ID and password are required.' });
  }

  if (containsDangerousMarkup(adminId) || containsDangerousMarkup(password)) {
    return res.status(400).json({ error: 'Invalid characters in credentials.' });
  }

  const expectedId = process.env.ADMIN_ID || 'admin@dollshop.com';
  const expectedPassword = process.env.ADMIN_PASSWORD || '123456';

  const idMatch =
    adminId.trim().length === expectedId.length &&
    crypto.timingSafeEqual(Buffer.from(adminId.trim()), Buffer.from(expectedId));
  const passMatch =
    password.length === expectedPassword.length &&
    crypto.timingSafeEqual(Buffer.from(password), Buffer.from(expectedPassword));

  if (!idMatch || !passMatch) {
    return res.status(401).json({ error: 'Invalid Admin ID or password.' });
  }

  loginAttempts.delete(req.ip || 'local');
  const token = issueToken(expectedId);
  return res.json({
    ok: true,
    token,
    admin: {
      id: expectedId,
      name: 'Store Manager',
      role: 'Shop Administrator',
    },
  });
});

// Protect all other /api routes
app.use('/api', requireAuth);

app.post('/api/admin/logout', (req, res) => {
  if (req.token) revokedTokens.add(req.token);
  res.json({ ok: true });
});

app.get('/api/settings', async (req, res) => {
  try {
    const settings = await db.getCrmSettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Doll Catalog CRUD
app.get('/api/dolls', async (req, res) => {
  try {
    const dolls = await db.listDolls();
    res.json(dolls);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/dolls', async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.name || !body.category) {
      return res.status(400).json({ error: 'Doll name and category are required.' });
    }
    if (containsDangerousMarkup(String(body.name)) || containsDangerousMarkup(String(body.category))) {
      return res.status(400).json({ error: 'Invalid characters in doll details.' });
    }
    if (Number(body.price || 0) < 0 || Number(body.stock_qty || 0) < 0) {
      return res.status(400).json({ error: 'Price and stock quantity cannot be negative.' });
    }
    const existingDolls = await db.listDolls();
    const sku = body.sku
      ? String(body.sku).trim()
      : `DOLL-${String(existingDolls.length + 1).padStart(3, '0')}`;

    if (existingDolls.some((d) => d.sku.toLowerCase() === sku.toLowerCase())) {
      return res.status(409).json({ error: `SKU "${sku}" already exists.` });
    }

    const created = await db.createDoll({
      sku,
      name: String(body.name).trim(),
      category: String(body.category).trim(),
      price: Number(body.price || 0),
      stock_qty: Number(body.stock_qty || 0),
      edition: body.edition ? String(body.edition).trim() : 'Standard',
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/dolls/:id', async (req, res) => {
  try {
    const updated = await db.updateDoll(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Doll not found.' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/dolls/:id', async (req, res) => {
  try {
    const ok = await db.deleteDoll(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Doll not found.' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Orders / Billing CRUD
app.get('/api/orders', async (req, res) => {
  try {
    const rows = await db.listOrders();
    const enriched = rows.map((r) => ({
      ...r,
      days_remaining: getDaysRemaining(r.followup_date),
      status: getOrderStatus(r),
    }));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const body = req.body || {};
    const required = ['customer_name', 'customer_whatsapp'];
    for (const field of required) {
      if (!body[field] || String(body[field]).trim() === '') {
        return res.status(400).json({ error: `Missing required field: ${field}` });
      }
      if (containsDangerousMarkup(String(body[field]))) {
        return res.status(400).json({ error: `Invalid characters in ${field}` });
      }
    }

    if (!isValidPhone(String(body.customer_whatsapp))) {
      return res.status(400).json({ error: 'Invalid WhatsApp phone number format.' });
    }
    if (Number(body.discount || 0) < 0 || (body.amount_paid !== undefined && Number(body.amount_paid) < 0)) {
      return res.status(400).json({ error: 'Discount and amount paid cannot be negative.' });
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'At least one doll item is required.' });
    }
    for (const it of rawItems) {
      if (Number(it.qty) < 1 || Number(it.unit_price) < 0) {
        return res.status(400).json({ error: 'Invalid item quantity or price.' });
      }
    }

    // Recompute line_total server-side
    const items = rawItems.map((it) => {
      const qty = Math.max(1, Number(it.qty || 1));
      const unitPrice = Math.max(0, Number(it.unit_price || 0));
      return {
        doll_id: Number(it.doll_id),
        sku: String(it.sku || ''),
        name: String(it.name || 'Doll Item'),
        qty,
        unit_price: unitPrice,
        line_total: qty * unitPrice,
      };
    });

    const sendWhatsapp = body.send_whatsapp !== false;
    const session = await db.getWhatsappSession();

    if (sendWhatsapp && session.status !== 'connected') {
      await db.logWhatsappMessage({
        order_id: null,
        type: 'receipt',
        phone: String(body.customer_whatsapp).trim(),
        message: `Blocked automated doll invoice for ${body.customer_name}: WhatsApp not connected.`,
        status: 'blocked',
      });
      return res.status(409).json({
        error: 'WhatsApp is not connected. Connect WhatsApp in WhatsApp Settings before dispatching automated bills.',
        code: 'WHATSAPP_NOT_CONNECTED',
      });
    }

    const subtotal = items.reduce((sum, it) => sum + it.line_total, 0);
    const discount = Math.max(0, Number(body.discount || 0));
    const totalAmount = Math.max(0, subtotal - discount);
    const amountPaid = Math.max(0, Number(body.amount_paid ?? totalAmount));
    const balance = Math.max(0, totalAmount - amountPaid);
    const today = new Date().toISOString().slice(0, 10);
    const dollSummary = items.map((it) => `${it.name} x${it.qty}`).join(', ');
    const invoiceNo = body.invoice_no ? String(body.invoice_no).trim() : await db.getNextInvoiceNo();

    const sendWhatsappConnected = sendWhatsapp && session.status === 'connected';
    const orderPayload = {
      invoice_no: invoiceNo,
      customer_name: String(body.customer_name).trim(),
      customer_whatsapp: String(body.customer_whatsapp).trim(),
      email: body.email ? String(body.email).trim() : '',
      address: body.address ? String(body.address).trim() : '',
      items,
      doll_summary: dollSummary,
      order_type: String(body.order_type || 'Walk-in Retail').trim(),
      gift_wrap: Boolean(body.gift_wrap),
      gift_message: body.gift_message ? String(body.gift_message).trim() : '',
      subtotal,
      discount,
      tax_amount: 0,
      total_amount: totalAmount,
      amount_paid: amountPaid,
      balance,
      payment_method: String(body.payment_method || 'UPI').trim(),
      payment_date: body.payment_date || today,
      followup_date:
        body.followup_date ||
        (balance > 0
          ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
          : today),
      whatsapp_sent: sendWhatsappConnected,
      reminder_sent: false,
    };

    const created = await db.createOrderAtomic(orderPayload, items, null);

    if (sendWhatsappConnected) {
      const receiptText = `Thank you, ${created.customer_name}, for choosing Ancy Loveeee Plate Decoration! Please find your invoice attached.`;
      try {
        const pdfBuffer = generateInvoicePdfBuffer(created);
        await whatsapp.sendDocument(
          created.customer_whatsapp,
          pdfBuffer,
          `${created.invoice_no}-Ancy-Loveeee.pdf`,
          receiptText
        );
        await db.logWhatsappMessage({
          order_id: created.id,
          type: 'receipt',
          phone: created.customer_whatsapp,
          message: `${receiptText} [PDF Attached]`,
          status: 'sent',
        });
      } catch (waErr) {
        await db.updateOrder(created.id, { whatsapp_sent: false });
        await db.logWhatsappMessage({
          order_id: created.id,
          type: 'receipt',
          phone: created.customer_whatsapp,
          message: `Failed to send WhatsApp receipt: ${waErr.message}`,
          status: 'failed',
        });
      }
    }

    res.status(201).json({
      ...created,
      days_remaining: getDaysRemaining(created.followup_date),
      status: getOrderStatus(created),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/orders/:id', async (req, res) => {
  try {
    const body = req.body || {};
    const existing = await db.getOrderById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Order record not found.' });
    }

    const subtotal = body.subtotal !== undefined ? Number(body.subtotal) : existing.subtotal;
    const discount = body.discount !== undefined ? Number(body.discount) : existing.discount;
    const totalAmount = Math.max(0, subtotal - discount);
    const amountPaid = body.amount_paid !== undefined ? Number(body.amount_paid) : existing.amount_paid;
    const balance = Math.max(0, totalAmount - amountPaid);

    const updated = await db.updateOrder(req.params.id, {
      ...body,
      subtotal,
      discount,
      total_amount: totalAmount,
      amount_paid: amountPaid,
      balance,
    });

    res.json({
      ...updated,
      days_remaining: getDaysRemaining(updated.followup_date),
      status: getOrderStatus(updated),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/orders/:id', async (req, res) => {
  try {
    const ok = await db.deleteOrderAtomic(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Order record not found.' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders/send-all-whatsapp', async (req, res) => {
  try {
    const session = await db.getWhatsappSession();
    if (!session || session.status !== 'connected') {
      return res.status(409).json({
        error: 'WhatsApp is not connected. Scan the QR code in WhatsApp Settings first.',
      });
    }

    const orders = await db.listOrders();
    const unsent = orders.filter((o) => !o.whatsapp_sent);
    let sentCount = 0;
    let failedCount = 0;

    for (const order of unsent) {
      const receiptText = `Thank you, ${order.customer_name}, for choosing Ancy Loveeee Plate Decoration! Please find your invoice attached.`;
      try {
        const pdfBuffer = generateInvoicePdfBuffer(order);
        await whatsapp.sendDocument(
          order.customer_whatsapp,
          pdfBuffer,
          `${order.invoice_no}-Ancy-Loveeee.pdf`,
          receiptText
        );
        await db.updateOrder(order.id, { whatsapp_sent: true });
        await db.logWhatsappMessage({
          order_id: order.id,
          type: 'receipt',
          phone: order.customer_whatsapp,
          message: receiptText,
          status: 'sent',
        });
        sentCount += 1;
      } catch (waErr) {
        failedCount += 1;
        await db.logWhatsappMessage({
          order_id: order.id,
          type: 'receipt',
          phone: order.customer_whatsapp,
          message: `Failed automated invoice ${order.invoice_no}: ${waErr.message}`,
          status: 'failed',
        });
      }
    }

    res.json({ ok: true, sentCount, failedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders/:id/send-whatsapp', async (req, res) => {
  try {
    const session = await db.getWhatsappSession();
    if (!session || session.status !== 'connected') {
      return res.status(409).json({
        error: 'WhatsApp is not connected. Scan the QR code in WhatsApp Settings first.',
      });
    }

    const order = await db.getOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order record not found.' });
    }

    const receiptText = `Thank you, ${order.customer_name}, for choosing Ancy Loveeee Plate Decoration! Please find your invoice attached.`;
    try {
      const pdfBuffer = generateInvoicePdfBuffer(order);
      await whatsapp.sendDocument(
        order.customer_whatsapp,
        pdfBuffer,
        `${order.invoice_no}-Ancy-Loveeee.pdf`,
        receiptText
      );
      const updated = await db.updateOrder(order.id, { whatsapp_sent: true });
      await db.logWhatsappMessage({
        order_id: order.id,
        type: 'receipt',
        phone: order.customer_whatsapp,
        message: receiptText,
        status: 'sent',
      });
      res.json({
        ok: true,
        order: {
          ...updated,
          days_remaining: getDaysRemaining(updated.followup_date),
          status: getOrderStatus(updated),
        },
      });
    } catch (waErr) {
      await db.logWhatsappMessage({
        order_id: order.id,
        type: 'receipt',
        phone: order.customer_whatsapp,
        message: `Failed automated invoice ${order.invoice_no}: ${waErr.message}`,
        status: 'failed',
      });
      res.status(502).json({ error: waErr.message || 'Failed to send WhatsApp invoice.' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WhatsApp Session & Audit Endpoints (Real Baileys QR Linking Only)
app.get('/api/whatsapp/status', async (req, res) => {
  try {
    const session = await db.getWhatsappSession();
    res.json({ ...session, error: whatsapp.getLastError() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/whatsapp/qr', async (req, res) => {
  try {
    const updated = await whatsapp.requestQrPairing();
    res.json({ ...updated, error: whatsapp.getLastError() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/whatsapp/disconnect', async (req, res) => {
  try {
    const updated = await whatsapp.disconnectSession();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/whatsapp/test', async (req, res) => {
  try {
    const { phone, message } = req.body || {};
    const targetPhone = phone ? String(phone).trim() : '';
    if (!targetPhone || !isValidPhone(targetPhone)) {
      return res.status(400).json({ error: 'Invalid recipient phone number.' });
    }
    const text =
      message && String(message).trim()
        ? String(message).trim()
        : 'DollShop Boutique: Transactional WhatsApp verification message.';
    if (containsDangerousMarkup(text)) {
      return res.status(400).json({ error: 'Invalid characters in message.' });
    }

    const session = await db.getWhatsappSession();
    if (session.status !== 'connected') {
      const blockedLog = await db.logWhatsappMessage({
        order_id: null,
        type: 'test',
        phone: targetPhone,
        message: text,
        status: 'blocked',
      });
      return res.status(409).json({
        error: 'WhatsApp is not connected. Scan the QR code in WhatsApp Settings first.',
        log: blockedLog,
      });
    }

    try {
      await whatsapp.sendMessage(targetPhone, text);
      const log = await db.logWhatsappMessage({
        order_id: null,
        type: 'test',
        phone: targetPhone,
        message: text,
        status: 'sent',
      });
      res.json({ ok: true, log });
    } catch (sendErr) {
      const failedLog = await db.logWhatsappMessage({
        order_id: null,
        type: 'test',
        phone: targetPhone,
        message: `${text} (Error: ${sendErr.message})`,
        status: 'failed',
      });
      res.status(502).json({ error: sendErr.message, log: failedLog });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/whatsapp/logs', async (req, res) => {
  try {
    const logs = await db.listWhatsappLogs(100);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Analytics
app.get('/api/analytics', async (req, res) => {
  try {
    const [orders, dolls] = await Promise.all([db.listOrders(), db.listDolls()]);
    const enriched = orders.map((r) => ({
      ...r,
      days_remaining: getDaysRemaining(r.followup_date),
      status: getOrderStatus(r),
    }));

    const total_orders = enriched.length;
    const completed_orders = enriched.filter((r) => r.status === 'Completed').length;
    const balance_due_orders = enriched.filter((r) => r.balance > 0).length;
    const low_stock_dolls = dolls.filter((d) => d.stock_qty <= 5).length;

    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthly_revenue = enriched
      .filter((r) => String(r.payment_date).startsWith(currentMonth))
      .reduce((sum, r) => sum + Number(r.amount_paid || 0), 0);

    const total_revenue = enriched.reduce((sum, r) => sum + Number(r.amount_paid || 0), 0);
    const pending_receivables = enriched.reduce((sum, r) => sum + Number(r.balance || 0), 0);
    const denom = total_revenue + pending_receivables;
    const collection_rate =
      denom > 0 ? Math.min(100, Math.max(0, Math.round((total_revenue / denom) * 100))) : 0;

    const typeMap = {};
    const methodMap = {};
    for (const r of enriched) {
      const t = r.order_type || 'Walk-in Retail';
      if (!typeMap[t]) typeMap[t] = { order_type: t, count: 0, revenue: 0 };
      typeMap[t].count += 1;
      typeMap[t].revenue += Number(r.amount_paid || 0);

      const m = r.payment_method || 'UPI';
      if (!methodMap[m]) methodMap[m] = { method: m, count: 0, amount: 0 };
      methodMap[m].count += 1;
      methodMap[m].amount += Number(r.amount_paid || 0);
    }

    res.json({
      total_orders,
      completed_orders,
      balance_due_orders,
      low_stock_dolls,
      monthly_revenue,
      total_revenue,
      pending_receivables,
      collection_rate,
      order_type_breakdown: Object.values(typeMap),
      payment_method_breakdown: Object.values(methodMap),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve built frontend in production
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

db.initDb()
  .then(async (info) => {
    await whatsapp.restoreIfPaired();
    app.listen(PORT, () => {
      console.log(`DollShop Billing CRM server running on http://localhost:${PORT} (DB mode: ${info.mode})`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
