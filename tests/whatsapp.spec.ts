import { test, expect } from '@playwright/test';

const ADMIN_ID = process.env.ADMIN_ID || 'admin@dollshop.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '123456';

test.describe('WhatsApp Module — Dedicated Playwright Functional Tests', () => {
  test('1. Auth gate & strict input validation on all WhatsApp endpoints', async ({ request }) => {
    // Unauthenticated requests must be rejected with 401
    expect((await request.get('/api/whatsapp/status')).status()).toBe(401);
    expect((await request.get('/api/whatsapp/logs')).status()).toBe(401);
    expect((await request.post('/api/whatsapp/qr')).status()).toBe(401);
    expect((await request.post('/api/whatsapp/disconnect')).status()).toBe(401);
    expect((await request.post('/api/whatsapp/test', { data: {} })).status()).toBe(401);

    const loginRes = await request.post('/api/admin/login', {
      data: { adminId: ADMIN_ID, password: ADMIN_PASSWORD },
    });
    const { token } = await loginRes.json();
    const headers = { Authorization: `Bearer ${token}` };

    // Invalid phone & XSS message rejected with 400
    const badPhone = await request.post('/api/whatsapp/test', {
      headers,
      data: { phone: 'abc', message: 'Hello' },
    });
    expect(badPhone.status()).toBe(400);

    const xssMsg = await request.post('/api/whatsapp/test', {
      headers,
      data: { phone: '+91 98111 22334', message: '<script>alert(1)</script>' },
    });
    expect(xssMsg.status()).toBe(400);
  });

  test('2. Unlinked dispatch gate blocks Test Dispatch & POS Receipt and logs Blocked audit entry', async ({ page, request }) => {
    const loginRes = await request.post('/api/admin/login', {
      data: { adminId: ADMIN_ID, password: ADMIN_PASSWORD },
    });
    const { token } = await loginRes.json();
    const headers = { Authorization: `Bearer ${token}` };

    await request.post('/api/whatsapp/disconnect', { headers });

    await page.goto('/');
    await page.getByLabel('Admin ID').fill(ADMIN_ID);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();

    await page.getByRole('button', { name: 'WhatsApp Settings' }).click();
    await expect(page.getByText('Disconnected', { exact: true })).toBeVisible();

    // Empty recipient validation
    await page.getByRole('button', { name: /Send Test Message/i }).click();
    await expect(page.getByRole('alert')).toContainText(/enter a recipient/i);

    // Valid recipient while disconnected -> blocked (409) & logged as Blocked
    await page.getByPlaceholder('Enter recipient WhatsApp number').fill('+91 98111 22334');
    await page.getByRole('button', { name: /Send Test Message/i }).click();
    await expect(page.getByRole('alert')).toContainText(/not connected/i);
    await expect(page.getByRole('table').getByText('Blocked').first()).toBeVisible();

    // POS Billing automated receipt must also be blocked while disconnected
    await page.getByRole('button', { name: 'POS & Billing' }).click();
    await expect(page.getByText(/WhatsApp Connection Required/i)).toBeVisible();
    await page.getByPlaceholder('e.g., Priya Sharma').fill('Ancy Test');
    await page.getByPlaceholder('+91 98765 43210').fill('+91 98111 22334');
    await page.getByPlaceholder('Type custom doll name...').fill('Test Custom Doll');
    await page.getByPlaceholder('Price (₹)').fill('500');
    await page.getByRole('button', { name: /Save Bill & Send WhatsApp Receipt/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /WhatsApp is not connected/i })).toBeVisible();
  });

  test('3. Real QR-only linking flow (Generate QR -> Awaiting Scan -> Refresh -> Cancel)', async ({ page, request }) => {
    const loginRes = await request.post('/api/admin/login', {
      data: { adminId: ADMIN_ID, password: ADMIN_PASSWORD },
    });
    const { token } = await loginRes.json();
    const headers = { Authorization: `Bearer ${token}` };
    await request.post('/api/whatsapp/disconnect', { headers });

    await page.goto('/');
    await page.getByLabel('Admin ID').fill(ADMIN_ID);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to CRM/i }).click();

    await page.getByRole('button', { name: 'WhatsApp Settings' }).click();

    // No fake Confirm Pairing button exists
    await expect(page.getByRole('button', { name: /Confirm Pairing/i })).toHaveCount(0);

    // Trigger Generate Pairing QR
    await page.getByRole('button', { name: /Generate Pairing QR/i }).click();
    await expect(page.getByText('Awaiting Scan')).toBeVisible();
    await expect(page.getByRole('button', { name: /Refresh QR/i })).toBeVisible();

    // Refresh QR stays in Awaiting Scan
    await page.getByRole('button', { name: /Refresh QR/i }).click();
    await expect(page.getByText('Awaiting Scan')).toBeVisible();

    // Cancel returns cleanly to Disconnected
    await page.getByRole('button', { name: 'Cancel' }).click({ force: true });
    await expect(page.getByText('Disconnected', { exact: true })).toBeVisible();
  });
});
