const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const LOCAL_STATE_FILE = path.join(__dirname, '..', '.crm-local-state.json');

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());

let pool = null;
if (hasDatabaseUrl) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
}

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const memoryStore = {
  nextDollId: 7,
  nextOrderId: 1,
  nextMessageId: 1,
  dolls: [
    {
      id: 1,
      sku: 'DOLL-POR-001',
      name: 'Victorian Porcelain Princess',
      category: 'Porcelain & Collectible',
      price: 3200,
      stock_qty: 12,
      edition: 'Limited Collector',
      created_at: new Date().toISOString(),
    },
    {
      id: 2,
      sku: 'DOLL-PLU-002',
      name: 'Organic Cotton Rag Doll (Bella)',
      category: 'Plush & Rag Dolls',
      price: 1450,
      stock_qty: 24,
      edition: 'Standard',
      created_at: new Date().toISOString(),
    },
    {
      id: 3,
      sku: 'DOLL-PLU-003',
      name: 'Pastel Bunny Twin Plush Set',
      category: 'Plush & Rag Dolls',
      price: 1850,
      stock_qty: 4,
      edition: 'Gift Edition',
      created_at: new Date().toISOString(),
    },
    {
      id: 4,
      sku: 'DOLL-HSE-004',
      name: 'Miniature Wooden Dollhouse Villa',
      category: 'Dollhouse & Accessories',
      price: 5800,
      stock_qty: 3,
      edition: 'Handcrafted',
      created_at: new Date().toISOString(),
    },
    {
      id: 5,
      sku: 'DOLL-GFT-005',
      name: 'Royal Bridal Doll Gift Hamper',
      category: 'Custom Gift Hampers',
      price: 4200,
      stock_qty: 8,
      edition: 'Bespoke',
      created_at: new Date().toISOString(),
    },
    {
      id: 6,
      sku: 'DOLL-ACC-006',
      name: 'Silk Wardrobe & Bonnet Set',
      category: 'Dollhouse & Accessories',
      price: 950,
      stock_qty: 19,
      edition: 'Standard',
      created_at: new Date().toISOString(),
    },
  ],
  orders: [],
  whatsapp_sessions: {
    id: 1,
    status: 'disconnected',
    phone_number: null,
    qr_data: null,
    anti_ban_mode: true,
    last_connected_at: null,
    updated_at: new Date().toISOString(),
  },
  whatsapp_messages: [],
  crm_settings: {
    id: 1,
    shop_name: 'DollShop Boutique',
    shop_phone: '+91 98765 43210',
    shop_email: 'orders@dollshopboutique.com',
    shop_address: '42 Blossom Avenue, Indiranagar, Bengaluru 560038',
    currency_symbol: '₹',
    categories: [
      'Porcelain & Collectible',
      'Plush & Rag Dolls',
      'Custom Gift Hampers',
      'Dollhouse & Accessories',
    ],
    updated_at: new Date().toISOString(),
  },
};

function saveLocalState() {
  if (pool) return;
  try {
    const tmpFile = `${LOCAL_STATE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(memoryStore, null, 2));
    fs.renameSync(tmpFile, LOCAL_STATE_FILE);
  } catch {
    // Ignore local state write errors
  }
}

function loadLocalState() {
  try {
    if (fs.existsSync(LOCAL_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        Object.assign(memoryStore, parsed);
      }
    }
  } catch {
    // Ignore local state read errors
  }
}

async function initDb() {
  if (!pool) {
    loadLocalState();
    return { mode: 'memory' };
  }

  try {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS dolls (
      id SERIAL PRIMARY KEY,
      sku VARCHAR(64) UNIQUE NOT NULL,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(120) NOT NULL,
      price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      edition VARCHAR(80) DEFAULT 'Standard',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      invoice_no VARCHAR(64) UNIQUE NOT NULL,
      customer_name VARCHAR(255) NOT NULL,
      customer_whatsapp VARCHAR(32) NOT NULL,
      email VARCHAR(255),
      address VARCHAR(255),
      items JSONB NOT NULL DEFAULT '[]',
      doll_summary TEXT NOT NULL,
      order_type VARCHAR(64) NOT NULL DEFAULT 'Walk-in Retail',
      gift_wrap BOOLEAN NOT NULL DEFAULT FALSE,
      gift_message TEXT,
      subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
      discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      tax_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      amount_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
      balance NUMERIC(10, 2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(64) NOT NULL DEFAULT 'UPI',
      payment_date DATE NOT NULL,
      followup_date DATE,
      whatsapp_sent BOOLEAN NOT NULL DEFAULT FALSE,
      reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
      reminder_sent_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS whatsapp_sessions (
      id INTEGER PRIMARY KEY DEFAULT 1,
      status VARCHAR(32) NOT NULL DEFAULT 'disconnected',
      phone_number VARCHAR(32),
      qr_data TEXT,
      anti_ban_mode BOOLEAN NOT NULL DEFAULT TRUE,
      last_connected_at TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS whatsapp_auth_files (
      filename VARCHAR(255) PRIMARY KEY,
      content TEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS whatsapp_messages (
      id SERIAL PRIMARY KEY,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      type VARCHAR(64) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      message TEXT NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'sent',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS crm_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      shop_name VARCHAR(255) NOT NULL DEFAULT 'DollShop Boutique',
      shop_phone VARCHAR(32) NOT NULL DEFAULT '+91 98765 43210',
      shop_email VARCHAR(255) NOT NULL DEFAULT 'orders@dollshopboutique.com',
      shop_address TEXT NOT NULL DEFAULT '42 Blossom Avenue, Indiranagar, Bengaluru 560038',
      currency_symbol VARCHAR(8) NOT NULL DEFAULT '₹',
      categories JSONB NOT NULL DEFAULT '["Porcelain & Collectible","Plush & Rag Dolls","Custom Gift Hampers","Dollhouse & Accessories"]',
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    INSERT INTO whatsapp_sessions (id, status, anti_ban_mode)
    VALUES (1, 'disconnected', TRUE)
    ON CONFLICT (id) DO NOTHING;
  `);

  await pool.query(`
    INSERT INTO crm_settings (id)
    VALUES (1)
    ON CONFLICT (id) DO NOTHING;
  `);

  // Seed initial doll catalog if empty
  const { rows: dollCount } = await pool.query('SELECT COUNT(*)::int AS cnt FROM dolls');
  if (dollCount[0].cnt === 0) {
    for (const d of memoryStore.dolls) {
      await pool.query(
        `INSERT INTO dolls (sku, name, category, price, stock_qty, edition)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (sku) DO NOTHING`,
        [d.sku, d.name, d.category, d.price, d.stock_qty, d.edition]
      );
    }
  }

    return { mode: 'neon' };
  } catch (err) {
    console.warn(`Neon PostgreSQL unreachable (${err.code || err.message}); falling back to in-memory store.`);
    pool = null;
    loadLocalState();
    return { mode: 'memory', reason: err.code || err.message };
  }
}

function normalizeDollRow(row) {
  return {
    ...row,
    price: Number(row.price || 0),
    stock_qty: Number(row.stock_qty || 0),
  };
}

function formatDateOnly(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 10) : d.toISOString().slice(0, 10);
}

function normalizeOrderRow(row) {
  return {
    ...row,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    tax_amount: Number(row.tax_amount || 0),
    total_amount: Number(row.total_amount || 0),
    amount_paid: Number(row.amount_paid || 0),
    balance: Number(row.balance || 0),
    payment_date: formatDateOnly(row.payment_date),
    followup_date: formatDateOnly(row.followup_date),
  };
}

// Dolls Catalog CRUD
async function listDolls() {
  if (!pool) {
    return [...memoryStore.dolls].sort((a, b) => a.id - b.id).map(normalizeDollRow);
  }
  const { rows } = await pool.query('SELECT * FROM dolls ORDER BY id ASC');
  return rows.map(normalizeDollRow);
}

async function createDoll(data) {
  if (!pool) {
    const newDoll = {
      id: memoryStore.nextDollId++,
      ...data,
      created_at: new Date().toISOString(),
    };
    memoryStore.dolls.push(newDoll);
    saveLocalState();
    return normalizeDollRow(newDoll);
  }
  const { rows } = await pool.query(
    `INSERT INTO dolls (sku, name, category, price, stock_qty, edition)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [data.sku, data.name, data.category, data.price, data.stock_qty, data.edition || 'Standard']
  );
  return normalizeDollRow(rows[0]);
}

async function updateDoll(id, data) {
  const numId = Number(id);
  if (!pool) {
    const idx = memoryStore.dolls.findIndex((d) => d.id === numId);
    if (idx === -1) return null;
    memoryStore.dolls[idx] = { ...memoryStore.dolls[idx], ...data, id: numId };
    saveLocalState();
    return normalizeDollRow(memoryStore.dolls[idx]);
  }
  const { rows: existingRows } = await pool.query('SELECT * FROM dolls WHERE id = $1', [numId]);
  if (!existingRows[0]) return null;
  const merged = { ...existingRows[0], ...data };
  const { rows } = await pool.query(
    `UPDATE dolls SET sku=$1, name=$2, category=$3, price=$4, stock_qty=$5, edition=$6
     WHERE id=$7 RETURNING *`,
    [merged.sku, merged.name, merged.category, merged.price, merged.stock_qty, merged.edition, numId]
  );
  return normalizeDollRow(rows[0]);
}

async function decrementDollStock(items) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const dollId = Number(item.doll_id);
    const qty = Number(item.qty || 0);
    if (!Number.isInteger(dollId) || dollId <= 0 || qty <= 0) continue;
    if (!pool) {
      const doll = memoryStore.dolls.find((d) => d.id === dollId);
      if (doll) doll.stock_qty = Math.max(0, doll.stock_qty - qty);
    } else {
      await pool.query(
        'UPDATE dolls SET stock_qty = GREATEST(0, stock_qty - $1) WHERE id = $2',
        [qty, dollId]
      );
    }
  }
  saveLocalState();
}

async function restoreDollStock(items) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const dollId = Number(item.doll_id);
    const qty = Number(item.qty || 0);
    if (!Number.isInteger(dollId) || dollId <= 0 || qty <= 0) continue;
    if (!pool) {
      const doll = memoryStore.dolls.find((d) => d.id === dollId);
      if (doll) doll.stock_qty += qty;
    } else {
      await pool.query(
        'UPDATE dolls SET stock_qty = stock_qty + $1 WHERE id = $2',
        [qty, dollId]
      );
    }
  }
  saveLocalState();
}

async function getNextInvoiceNo() {
  const year = new Date().getFullYear();
  if (!pool) {
    const seq = 1000 + memoryStore.nextOrderId;
    return `DS-${year}-${seq}`;
  }
  const { rows } = await pool.query('SELECT COALESCE(MAX(id), 0)::int AS max_id FROM orders');
  return `DS-${year}-${1001 + rows[0].max_id}`;
}

async function deleteDoll(id) {
  const numId = Number(id);
  if (!pool) {
    const idx = memoryStore.dolls.findIndex((d) => d.id === numId);
    if (idx === -1) return false;
    memoryStore.dolls.splice(idx, 1);
    saveLocalState();
    return true;
  }
  const res = await pool.query('DELETE FROM dolls WHERE id = $1', [numId]);
  return res.rowCount > 0;
}

// Orders / Billing CRUD
async function listOrders() {
  if (!pool) {
    return [...memoryStore.orders].sort((a, b) => b.id - a.id).map(normalizeOrderRow);
  }
  const { rows } = await pool.query('SELECT * FROM orders ORDER BY id DESC');
  return rows.map(normalizeOrderRow);
}

async function getOrderById(id) {
  const numId = Number(id);
  if (!pool) {
    const found = memoryStore.orders.find((o) => o.id === numId);
    return found ? normalizeOrderRow(found) : null;
  }
  const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [numId]);
  return rows[0] ? normalizeOrderRow(rows[0]) : null;
}

async function createOrder(data) {
  if (!pool) {
    const newRow = {
      id: memoryStore.nextOrderId++,
      ...data,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    memoryStore.orders.unshift(newRow);
    saveLocalState();
    return normalizeOrderRow(newRow);
  }

  const { rows } = await pool.query(
    `INSERT INTO orders (
      invoice_no, customer_name, customer_whatsapp, email, address, items, doll_summary,
      order_type, gift_wrap, gift_message, subtotal, discount, tax_amount, total_amount,
      amount_paid, balance, payment_method, payment_date, followup_date, whatsapp_sent, reminder_sent
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21
    ) RETURNING *`,
    [
      data.invoice_no,
      data.customer_name,
      data.customer_whatsapp,
      data.email || null,
      data.address || null,
      JSON.stringify(data.items || []),
      data.doll_summary,
      data.order_type || 'Walk-in Retail',
      Boolean(data.gift_wrap),
      data.gift_message || '',
      data.subtotal,
      data.discount,
      data.tax_amount || 0,
      data.total_amount,
      data.amount_paid,
      data.balance,
      data.payment_method,
      data.payment_date,
      data.followup_date || null,
      Boolean(data.whatsapp_sent),
      Boolean(data.reminder_sent),
    ]
  );
  return normalizeOrderRow(rows[0]);
}

async function updateOrder(id, data) {
  const numId = Number(id);
  if (!pool) {
    const idx = memoryStore.orders.findIndex((o) => o.id === numId);
    if (idx === -1) return null;
    memoryStore.orders[idx] = {
      ...memoryStore.orders[idx],
      ...data,
      id: numId,
      updated_at: new Date().toISOString(),
    };
    saveLocalState();
    return normalizeOrderRow(memoryStore.orders[idx]);
  }

  const existing = await getOrderById(numId);
  if (!existing) return null;
  const merged = { ...existing, ...data };

  const { rows } = await pool.query(
    `UPDATE orders SET
      customer_name=$1, customer_whatsapp=$2, email=$3, address=$4, items=$5, doll_summary=$6,
      order_type=$7, gift_wrap=$8, gift_message=$9, subtotal=$10, discount=$11, tax_amount=$12,
      total_amount=$13, amount_paid=$14, balance=$15, payment_method=$16, payment_date=$17,
      followup_date=$18, whatsapp_sent=$19, reminder_sent=$20, reminder_sent_at=$21, updated_at=NOW()
    WHERE id=$22 RETURNING *`,
    [
      merged.customer_name,
      merged.customer_whatsapp,
      merged.email || null,
      merged.address || null,
      JSON.stringify(merged.items || []),
      merged.doll_summary,
      merged.order_type,
      Boolean(merged.gift_wrap),
      merged.gift_message || '',
      merged.subtotal,
      merged.discount,
      merged.tax_amount || 0,
      merged.total_amount,
      merged.amount_paid,
      merged.balance,
      merged.payment_method,
      merged.payment_date,
      merged.followup_date || null,
      Boolean(merged.whatsapp_sent),
      Boolean(merged.reminder_sent),
      merged.reminder_sent_at || null,
      numId,
    ]
  );
  return rows[0] ? normalizeOrderRow(rows[0]) : null;
}

async function deleteOrder(id) {
  const numId = Number(id);
  if (!pool) {
    const idx = memoryStore.orders.findIndex((o) => o.id === numId);
    if (idx === -1) return false;
    memoryStore.orders.splice(idx, 1);
    saveLocalState();
    return true;
  }
  const res = await pool.query('DELETE FROM orders WHERE id = $1', [numId]);
  return res.rowCount > 0;
}

// WhatsApp Session & Logs
async function getWhatsappSession() {
  if (!pool) {
    return { ...memoryStore.whatsapp_sessions };
  }
  const { rows } = await pool.query('SELECT * FROM whatsapp_sessions WHERE id = 1');
  return rows[0];
}

async function updateWhatsappSession(updates) {
  if (!pool) {
    memoryStore.whatsapp_sessions = {
      ...memoryStore.whatsapp_sessions,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    saveLocalState();
    return { ...memoryStore.whatsapp_sessions };
  }
  const current = await getWhatsappSession();
  const merged = { ...current, ...updates };
  const { rows } = await pool.query(
    `UPDATE whatsapp_sessions
     SET status=$1, phone_number=$2, qr_data=$3, anti_ban_mode=$4, last_connected_at=$5, updated_at=NOW()
     WHERE id=1 RETURNING *`,
    [
      merged.status,
      merged.phone_number || null,
      merged.qr_data || null,
      Boolean(merged.anti_ban_mode),
      merged.last_connected_at || null,
    ]
  );
  return rows[0];
}

async function logWhatsappMessage({ order_id = null, type, phone, message, status = 'sent' }) {
  if (!pool) {
    const entry = {
      id: memoryStore.nextMessageId++,
      order_id,
      type,
      phone,
      message,
      status,
      created_at: new Date().toISOString(),
    };
    memoryStore.whatsapp_messages.unshift(entry);
    saveLocalState();
    return entry;
  }
  const { rows } = await pool.query(
    `INSERT INTO whatsapp_messages (order_id, type, phone, message, status)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [order_id, type, phone, message, status]
  );
  return rows[0];
}

async function listWhatsappLogs(limit = 100) {
  if (!pool) {
    return memoryStore.whatsapp_messages.slice(0, limit);
  }
  const { rows } = await pool.query(
    'SELECT * FROM whatsapp_messages ORDER BY created_at DESC, id DESC LIMIT $1',
    [limit]
  );
  return rows;
}

async function getCrmSettings() {
  if (!pool) {
    return { ...memoryStore.crm_settings };
  }
  const { rows } = await pool.query('SELECT * FROM crm_settings WHERE id = 1');
  return rows[0];
}

async function createOrderAtomic(data, items, whatsappLogPayload) {
  if (!pool) {
    const created = await createOrder(data);
    await decrementDollStock(items);
    if (whatsappLogPayload) {
      await logWhatsappMessage({ ...whatsappLogPayload, order_id: created.id });
    }
    return created;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO orders (
        invoice_no, customer_name, customer_whatsapp, email, address, items, doll_summary,
        order_type, gift_wrap, gift_message, subtotal, discount, tax_amount, total_amount,
        amount_paid, balance, payment_method, payment_date, followup_date, whatsapp_sent, reminder_sent
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21
      ) RETURNING *`,
      [
        data.invoice_no,
        data.customer_name,
        data.customer_whatsapp,
        data.email || null,
        data.address || null,
        JSON.stringify(data.items || []),
        data.doll_summary,
        data.order_type || 'Walk-in Retail',
        Boolean(data.gift_wrap),
        data.gift_message || '',
        data.subtotal,
        data.discount,
        data.tax_amount || 0,
        data.total_amount,
        data.amount_paid,
        data.balance,
        data.payment_method,
        data.payment_date,
        data.followup_date || null,
        Boolean(data.whatsapp_sent),
        Boolean(data.reminder_sent),
      ]
    );
    const created = normalizeOrderRow(rows[0]);

    for (const item of items) {
      const dollId = Number(item.doll_id);
      const qty = Number(item.qty || 0);
      if (Number.isInteger(dollId) && dollId > 0 && qty > 0) {
        await client.query(
          'UPDATE dolls SET stock_qty = GREATEST(0, stock_qty - $1) WHERE id = $2',
          [qty, dollId]
        );
      }
    }

    if (whatsappLogPayload) {
      await client.query(
        `INSERT INTO whatsapp_messages (order_id, type, phone, message, status)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          created.id,
          whatsappLogPayload.type,
          whatsappLogPayload.phone,
          whatsappLogPayload.message,
          whatsappLogPayload.status || 'sent',
        ]
      );
    }

    await client.query('COMMIT');
    return created;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function deleteOrderAtomic(id) {
  const numId = Number(id);
  if (!pool) {
    const existing = await getOrderById(numId);
    if (!existing) return false;
    await restoreDollStock(existing.items);
    return deleteOrder(numId);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1', [numId]);
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return false;
    }
    const existing = normalizeOrderRow(rows[0]);
    for (const item of existing.items) {
      const dollId = Number(item.doll_id);
      const qty = Number(item.qty || 0);
      if (Number.isInteger(dollId) && dollId > 0 && qty > 0) {
        await client.query('UPDATE dolls SET stock_qty = stock_qty + $1 WHERE id = $2', [
          qty,
          dollId,
        ]);
      }
    }
    await client.query('DELETE FROM orders WHERE id = $1', [numId]);
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

let lastAuthBackupMs = 0;

async function saveWhatsappAuthSnapshot(authDir) {
  if (!pool || !fs.existsSync(authDir)) return;
  try {
    const files = fs.readdirSync(authDir).filter((f) => f.endsWith('.json'));
    const names = [];
    const contents = [];
    let newestMtime = lastAuthBackupMs;
    for (const file of files) {
      const fullPath = path.join(authDir, file);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      // Only upload creds.json or files modified since last snapshot to minimize DB egress/bandwidth
      if (file !== 'creds.json' && stat.mtimeMs <= lastAuthBackupMs) continue;
      if (stat.mtimeMs > newestMtime) newestMtime = stat.mtimeMs;
      names.push(file);
      contents.push(fs.readFileSync(fullPath, 'utf8'));
    }
    if (names.length === 0) return;
    await pool.query(
      `INSERT INTO whatsapp_auth_files (filename, content, updated_at)
       SELECT f, c, NOW() FROM UNNEST($1::text[], $2::text[]) AS t(f, c)
       ON CONFLICT (filename) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()`,
      [names, contents]
    );
    lastAuthBackupMs = newestMtime;
  } catch (err) {
    console.warn('saveWhatsappAuthSnapshot failed:', err.message);
  }
}

async function restoreWhatsappAuthSnapshot(authDir) {
  if (!pool) return false;
  try {
    const { rows } = await pool.query('SELECT filename, content FROM whatsapp_auth_files');
    if (!rows.length) return false;
    fs.mkdirSync(authDir, { recursive: true });
    for (const row of rows) {
      const safeName = path.basename(String(row.filename));
      fs.writeFileSync(path.join(authDir, safeName), row.content, 'utf8');
    }
    return fs.existsSync(path.join(authDir, 'creds.json'));
  } catch (err) {
    console.warn('restoreWhatsappAuthSnapshot failed:', err.message);
    return false;
  }
}

async function clearWhatsappAuthSnapshot() {
  if (!pool) return;
  try {
    await pool.query('DELETE FROM whatsapp_auth_files');
  } catch (err) {
    console.warn('clearWhatsappAuthSnapshot failed:', err.message);
  }
}

module.exports = {
  initDb,
  hasDatabaseUrl,
  listDolls,
  createDoll,
  updateDoll,
  decrementDollStock,
  restoreDollStock,
  getNextInvoiceNo,
  deleteDoll,
  listOrders,
  getOrderById,
  createOrder,
  createOrderAtomic,
  updateOrder,
  deleteOrder,
  deleteOrderAtomic,
  getWhatsappSession,
  updateWhatsappSession,
  saveWhatsappAuthSnapshot,
  restoreWhatsappAuthSnapshot,
  clearWhatsappAuthSnapshot,
  logWhatsappMessage,
  listWhatsappLogs,
  getCrmSettings,
};
