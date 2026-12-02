import { test, expect } from '@playwright/test';

const ADMIN_ID = process.env.ADMIN_ID || 'admin@dollshop.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '123456';

test.describe('DollShop Boutique Billing CRM — Deep Security & Real WhatsApp Gate E2E', () => {
  test('1. API Auth, Token Revocation, Security Headers & Input Validation', async ({ page, request }) => {
    const protectedGets = ['/api/orders', '/api/dolls', '/api/whatsapp/status', '/api/whatsapp/logs', '/api/analytics'];
    for (const ep of protectedGets) {
      const res = await request.get(ep);
      expect(res.status(), `Expected 401 for unauthenticated GET ${ep}`).toBe(401);
    }

    const protectedPosts = ['/api/whatsapp/qr', '/api/whatsapp/test', '/api/orders', '/api/dolls'];
    for (const ep of protectedPosts) {
      const res = await request.post(ep, { data: {} });
      expect(res.status(), `Expected 401 for unauthenticated POST ${ep}`).toBe(401);
    }

    const tamperedRes = await request.get('/api/orders', {
      headers: { Authorization: 'Bearer invalid.tamperedtoken' },
    });
    expect(tamperedRes.status()).toBe(401);

    const healthRes = await request.get('/api/health');
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers()['x-frame-options']).toBe('DENY');

    const loginRes = await request.post('/api/admin/login', {
      data: { adminId: ADMIN_ID, password: ADMIN_PASSWORD },
    });
    expect(loginRes.status()).toBe(200);
    const { token } = await loginRes.json();
    const authHeaders = { Authorization: `Bearer ${token}` };

    const badPhoneRes = await request.post('/api/whatsapp/test', {
      headers: authHeaders,
      data: { phone: '<script>alert(1)</script>', message: 'test' },
    });
    expect(badPhoneRes.status()).toBe(400);

    const negDollRes = await request.post('/api/dolls', {
      headers: authHeaders,
      data: { name: 'Test Doll', category: 'Plush', price: -100, stock_qty: 5 },
    });
    expect(negDollRes.status()).toBe(400);

    const logoutRes = await request.post('/api/admin/logout', { headers: authHeaders });
    expect(logoutRes.status()).toBe(200);
    const afterLogout = await request.get('/api/orders', { headers: authHeaders });
    expect(afterLogout.status()).toBe(401);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Ancy Loveeee CRM' })).toBeVisible();
    await page.getByLabel('Admin ID').fill('<script>alert(1)</script>');
    await page.getByLabel('Password').fill('wrongpass');
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Invalid/i);

    await page.getByLabel('Admin ID').fill(ADMIN_ID);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('2. Real WhatsApp QR-only linking (no fake connect/sent) & POS stock sync', async ({ page, request }) => {
    const loginRes = await request.post('/api/admin/login', {
      data: { adminId: ADMIN_ID, password: ADMIN_PASSWORD },
    });
    const { token } = await loginRes.json();
    const authHeaders = { Authorization: `Bearer ${token}` };

    await request.post('/api/whatsapp/disconnect', { headers: authHeaders });

    await page.goto('/');
    await page.getByLabel('Admin ID').fill(ADMIN_ID);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();

    // Verify WhatsApp Settings starts Disconnected with no fake Confirm button
    await page.getByRole('button', { name: 'WhatsApp Settings' }).click();
    await expect(page.getByText('Disconnected', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Confirm Pairing/i })).toHaveCount(0);

    // Unlinked dispatch must be blocked and logged as Blocked (never fake Sent)
    await page.getByPlaceholder('Enter recipient WhatsApp number').fill('+91 98111 22334');
    await page.getByRole('button', { name: /Send Test Message/i }).click();
    await expect(page.getByRole('alert')).toContainText(/not connected/i);
    await expect(page.getByRole('table').getByText('Blocked').first()).toBeVisible();

    // Clicking Generate Pairing QR enters qr_pending (real Baileys QR flow)
    await page.getByRole('button', { name: /Generate Pairing QR/i }).click();
    await expect(page.getByText('Awaiting Scan')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    // Verify POS order creation with send_whatsapp: false still decrements & restores stock
    const initialDolls = await (await request.get('/api/dolls', { headers: authHeaders })).json();
    const initialStock = initialDolls[0].stock_qty;

    const orderRes = await request.post('/api/orders', {
      headers: authHeaders,
      data: {
        customer_name: 'Kavya Menon',
        customer_whatsapp: '+91 98111 22334',
        items: [{ doll_id: initialDolls[0].id, sku: initialDolls[0].sku, name: initialDolls[0].name, qty: 1, unit_price: initialDolls[0].price }],
        send_whatsapp: false,
      },
    });
    expect(orderRes.status()).toBe(201);
    const createdOrder = await orderRes.json();

    const afterOrderDolls = await (await request.get('/api/dolls', { headers: authHeaders })).json();
    expect(afterOrderDolls[0].stock_qty).toBe(initialStock - 1);

    await request.delete(`/api/orders/${createdOrder.id}`, { headers: authHeaders });
    const restoredDolls = await (await request.get('/api/dolls', { headers: authHeaders })).json();
    expect(restoredDolls[0].stock_qty).toBe(initialStock);
  });

  test('3. Responsive layout: zero horizontal overflow across Mobile, Tablet, Laptop, Desktop, and 4K TV', async ({ page }) => {
    const viewports = [
      { name: 'Mobile', width: 375, height: 812 },
      { name: 'Tablet', width: 768, height: 1024 },
      { name: 'Laptop', width: 1366, height: 768 },
      { name: 'Desktop', width: 1920, height: 1080 },
      { name: '4K TV', width: 3840, height: 2160 },
    ];

    await page.goto('/');
    await page.getByLabel('Admin ID').fill(ADMIN_ID);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(overflow, `Horizontal overflow detected at ${vp.name} (${vp.width}px)`).toBe(false);
    }
  });

  test('4. POS Billing button interactions: Add Product, Catalog toggle, Remove row, Download PDF', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Admin ID').fill(ADMIN_ID);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'POS & Billing' }).click();
    await expect(page.getByText('Section B — Doll Selection & Gift Options')).toBeVisible();

    // 1. Default row is custom typing mode
    await page.getByPlaceholder('Type custom doll name...').fill('Handmade Teddy');
    await page.getByPlaceholder('Price (₹)').fill('750');
    await expect(page.getByRole('table').getByText('Handmade Teddy')).toBeVisible();
    await expect(page.getByRole('table').getByText('₹750').first()).toBeVisible();

    // 2. Click "+ Add Product" -> adds a second row, "+ Add Product" stays on first row
    await page.getByRole('button', { name: 'Add Product' }).click();
    await expect(page.getByPlaceholder('Type custom doll name...')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Add Product' })).toHaveCount(1);

    // 3. Click "Catalog" on second row -> switches to catalog dropdown
    await page.locator('form').getByRole('button', { name: 'Catalog' }).nth(1).click();
    await expect(page.locator('select').filter({ hasText: /Victorian Porcelain Princess/i })).toBeVisible();

    // 4. Remove second row
    await page.getByTitle('Remove row').nth(1).click();
    await expect(page.getByPlaceholder('Type custom doll name...')).toHaveCount(1);

    // 5. Download PDF button triggers file download
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download PDF/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/DS-\d{4}-\d+-invoice\.pdf/);
  });

  test('5. Custom doll items (negative/large doll_id) save without integer out-of-range errors', async ({ request }) => {
    const loginRes = await request.post('/api/admin/login', {
      data: { adminId: ADMIN_ID, password: ADMIN_PASSWORD },
    });
    const { token } = await loginRes.json();

    const createRes = await request.post('/api/orders', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        invoice_no: `DS-2026-CUST-${Date.now().toString().slice(-4)}`,
        customer_name: 'Custom Item Tester',
        customer_whatsapp: '+91 98765 00001',
        items: [
          { doll_id: -1, sku: 'CUSTOM', name: 'Custom Plate A', qty: 1, unit_price: 500, line_total: 500 },
          { doll_id: -2, sku: 'CUSTOM', name: 'Custom Plate B', qty: 2, unit_price: 300, line_total: 600 },
        ],
        amount_paid: 1100,
        payment_method: 'UPI',
        payment_date: new Date().toISOString().slice(0, 10),
        send_whatsapp: false,
      },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created.total_amount).toBe(1100);

    // Cleanup
    const delRes = await request.delete(`/api/orders/${created.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(delRes.status()).toBe(200);
  });
});
