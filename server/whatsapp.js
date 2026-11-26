const path = require('path');
const fs = require('fs');
const db = require('./db');

const AUTH_DIR = path.join(__dirname, '..', '.whatsapp-auth');

let sock = null;
let pairingInProgress = false;
let lastError = null;

function formatJid(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits || digits.length < 7) {
    throw new Error('Invalid WhatsApp phone number.');
  }
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `${normalized}@s.whatsapp.net`;
}

function extractPhoneFromUser(user) {
  if (!user || !user.id) return null;
  const raw = String(user.id).split(':')[0].split('@')[0];
  return raw ? `+${raw}` : null;
}

async function initSocket() {
  if (pairingInProgress) return;
  pairingInProgress = true;
  lastError = null;

  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const baileys = await import('@whiskeysockets/baileys');
    const makeWASocket = baileys.default?.default || baileys.default || baileys.makeWASocket;
    const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      const v = await fetchLatestBaileysVersion();
      version = v.version;
    } catch {
      version = undefined;
    }

    // Minimal silent logger
    const logger = {
      level: 'silent',
      trace: () => {},
      debug: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
      fatal: () => {},
      child: () => logger,
    };

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger,
      browser: ['DollShop CRM', 'Chrome', '1.0.0'],
      connectTimeoutMs: 20_000,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        lastError = null;
        await db.updateWhatsappSession({
          status: 'qr_pending',
          qr_data: qr,
          anti_ban_mode: true,
        });
      }

      if (connection === 'open') {
        lastError = null;
        pairingInProgress = false;
        const phone = extractPhoneFromUser(sock?.user);
        await db.updateWhatsappSession({
          status: 'connected',
          phone_number: phone,
          qr_data: null,
          anti_ban_mode: true,
          last_connected_at: new Date().toISOString(),
        });
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const errMsg = lastDisconnect?.error?.message || 'Connection closed';
        const loggedOut = statusCode === DisconnectReason.loggedOut;
        pairingInProgress = false;

        if (loggedOut) {
          sock = null;
          if (fs.existsSync(AUTH_DIR)) {
            fs.rmSync(AUTH_DIR, { recursive: true, force: true });
          }
          await db.updateWhatsappSession({
            status: 'disconnected',
            phone_number: null,
            qr_data: null,
          });
        } else {
          lastError = errMsg;
          // Auto-reconnect only if creds already exist (persisted session)
          const credsExist = fs.existsSync(path.join(AUTH_DIR, 'creds.json'));
          if (credsExist) {
            setTimeout(() => initSocket(), 3000);
          } else {
            await db.updateWhatsappSession({
              status: 'disconnected',
              qr_data: null,
            });
          }
        }
      }
    });
  } catch (err) {
    pairingInProgress = false;
    lastError = err.message || 'Failed to initialize WhatsApp client.';
    await db.updateWhatsappSession({
      status: 'disconnected',
      qr_data: null,
    });
  }
}

async function restoreIfPaired() {
  if (fs.existsSync(path.join(AUTH_DIR, 'creds.json'))) {
    await initSocket();
  } else {
    // Ensure DB does not falsely report connected without real auth creds
    const session = await db.getWhatsappSession();
    if (session && session.status !== 'disconnected') {
      await db.updateWhatsappSession({
        status: 'disconnected',
        phone_number: null,
        qr_data: null,
      });
    }
  }
}

async function requestQrPairing() {
  lastError = null;
  if (sock) {
    try {
      sock.end(undefined);
    } catch {
      // ignore
    }
    sock = null;
  }
  pairingInProgress = false;
  await db.updateWhatsappSession({
    status: 'qr_pending',
    qr_data: null,
    anti_ban_mode: true,
  });
  // Start Baileys in background; QR arrives via connection.update
  initSocket();
  return db.getWhatsappSession();
}

async function disconnectSession() {
  pairingInProgress = false;
  lastError = null;
  if (sock) {
    try {
      await sock.logout();
    } catch {
      try {
        sock.end(undefined);
      } catch {
        // ignore
      }
    }
    sock = null;
  }
  if (fs.existsSync(AUTH_DIR)) {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  }
  return db.updateWhatsappSession({
    status: 'disconnected',
    phone_number: null,
    qr_data: null,
  });
}

async function sendMessage(phone, text) {
  const session = await db.getWhatsappSession();
  if (!sock || session.status !== 'connected') {
    throw new Error('WhatsApp is not connected. Scan the QR code in WhatsApp Settings first.');
  }
  const jid = formatJid(phone);
  await sock.sendMessage(jid, { text });
  return { ok: true, jid };
}

function getLastError() {
  return lastError;
}

module.exports = {
  restoreIfPaired,
  requestQrPairing,
  disconnectSession,
  sendMessage,
  getLastError,
};
