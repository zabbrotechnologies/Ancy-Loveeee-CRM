const path = require('path');
const fs = require('fs');
const db = require('./db');

const AUTH_DIR = path.join(__dirname, '..', '.whatsapp-auth');

let sock = null;
let activeSocketId = 0;
let pairingInProgress = false;
let lastError = null;
let cachedVersion = null;
let lastVersionFetchAt = 0;
let reconnectAttempts = 0;
let authBackupTimer = null;
let sendQueue = Promise.resolve();

const FALLBACK_WA_VERSION = [2, 3000, 1056658690];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scheduleAuthBackup() {
  if (authBackupTimer) clearTimeout(authBackupTimer);
  // Batch rapid Baileys creds/key updates into at most 1 DB sync per minute (cuts outbound bandwidth)
  authBackupTimer = setTimeout(() => {
    authBackupTimer = null;
    db.saveWhatsappAuthSnapshot(AUTH_DIR).catch(() => {});
  }, 60_000);
}

function enqueueSend(taskFn) {
  const run = sendQueue.then(taskFn, taskFn);
  sendQueue = run.catch(() => {});
  return run;
}

async function simulateHumanPresence(jid) {
  if (!sock) return;
  try {
    await sock.presenceSubscribe(jid).catch(() => {});
    await sock.sendPresenceUpdate('composing', jid).catch(() => {});
    await sleep(600 + Math.floor(Math.random() * 500));
    await sock.sendPresenceUpdate('paused', jid).catch(() => {});
  } catch {
    // Non-fatal; continue sending
  }
}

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

function cleanupSocket() {
  if (!sock) return;
  try {
    sock.ev.removeAllListeners();
  } catch {
    // ignore
  }
  try {
    sock.end(undefined);
  } catch {
    // ignore
  }
  sock = null;
}

async function initSocket() {
  if (pairingInProgress) return;
  pairingInProgress = true;
  lastError = null;
  cleanupSocket();

  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const baileys = await import('@whiskeysockets/baileys');
    const makeWASocket = baileys.default?.default || baileys.default || baileys.makeWASocket;
    const { useMultiFileAuthState, DisconnectReason, fetchLatestWaWebVersion, fetchLatestBaileysVersion } = baileys;

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

    // Fetch latest WA Web version at most once every 7 days to stay well under 1 GB/month bandwidth (sw.js is ~1.5MB)
    const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
    if (!cachedVersion || Date.now() - lastVersionFetchAt > SEVEN_DAYS) {
      try {
        const fetchVer = fetchLatestWaWebVersion
          ? () => fetchLatestWaWebVersion({})
          : () => fetchLatestBaileysVersion();
        const v = await Promise.race([
          fetchVer(),
          new Promise((_, rej) => setTimeout(() => rej(new Error('version timeout')), 4500)),
        ]);
        if (v?.isLatest && Array.isArray(v?.version)) {
          cachedVersion = v.version;
        }
        lastVersionFetchAt = Date.now();
      } catch {
        lastVersionFetchAt = Date.now();
      }
    }
    if (!cachedVersion) {
      cachedVersion = FALLBACK_WA_VERSION;
    }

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

    const socketId = ++activeSocketId;
    sock = makeWASocket({
      version: cachedVersion,
      auth: state,
      printQRInTerminal: false,
      logger,
      browser: baileys.Browsers?.ubuntu?.('Chrome') || ['Ubuntu', 'Chrome', '20.0.04'],
      // Skip heavy chat history, group chats, broadcasts, and status updates to save bandwidth & RAM
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      shouldIgnoreJid: (jid) =>
        Boolean(jid && (jid.endsWith('@g.us') || jid.endsWith('@broadcast') || jid === 'status@broadcast')),
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 15_000,
      defaultQueryTimeoutMs: 15_000,
      keepAliveIntervalMs: 60_000,
      getMessage: async () => undefined,
    });

    sock.ev.on('creds.update', async () => {
      await saveCreds();
      scheduleAuthBackup();
    });

    sock.ev.on('connection.update', async (update) => {
      if (socketId !== activeSocketId) return;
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
        reconnectAttempts = 0;
        const phone = extractPhoneFromUser(sock?.user);
        await db.saveWhatsappAuthSnapshot(AUTH_DIR);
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
        const restartRequired = statusCode === DisconnectReason.restartRequired;
        pairingInProgress = false;

        if (loggedOut) {
          sock = null;
          reconnectAttempts = 0;
          lastError = 'WhatsApp was unlinked from your phone. Click Generate Pairing QR to re-link.';
          if (fs.existsSync(AUTH_DIR)) {
            fs.rmSync(AUTH_DIR, { recursive: true, force: true });
          }
          await db.clearWhatsappAuthSnapshot();
          await db.updateWhatsappSession({
            status: 'disconnected',
            phone_number: null,
            qr_data: null,
          });
        } else {
          cleanupSocket();
          lastError = restartRequired
            ? null
            : `${errMsg} (code: ${statusCode || 'none'}, v: ${Array.isArray(cachedVersion) ? cachedVersion.join('.') : 'default'})`;
          const credsExist = fs.existsSync(path.join(AUTH_DIR, 'creds.json'));
          if (credsExist) {
            const delayMs = restartRequired
              ? 100
              : Math.min(15_000, 1500 * Math.pow(2, reconnectAttempts));
            reconnectAttempts = Math.min(reconnectAttempts + 1, 5);
            setTimeout(() => initSocket(), delayMs);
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
  if (!fs.existsSync(path.join(AUTH_DIR, 'creds.json'))) {
    await db.restoreWhatsappAuthSnapshot(AUTH_DIR);
  }
  if (fs.existsSync(path.join(AUTH_DIR, 'creds.json'))) {
    await initSocket();
  } else {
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
  await db.clearWhatsappAuthSnapshot();
  return db.updateWhatsappSession({
    status: 'disconnected',
    phone_number: null,
    qr_data: null,
  });
}

async function sendMessage(phone, text) {
  return enqueueSend(async () => {
    const session = await db.getWhatsappSession();
    if (!sock || session.status !== 'connected') {
      throw new Error('WhatsApp is not connected. Scan the QR code in WhatsApp Settings first.');
    }
    const jid = formatJid(phone);
    await simulateHumanPresence(jid);
    await Promise.race([
      sock.sendMessage(jid, { text }),
      new Promise((_, rej) =>
        setTimeout(() => rej(new Error('WhatsApp send timed out. Please check connection.')), 12_000)
      ),
    ]);
    await sleep(900 + Math.floor(Math.random() * 700));
    return { ok: true, jid };
  });
}

async function sendDocument(phone, buffer, fileName, caption) {
  return enqueueSend(async () => {
    const session = await db.getWhatsappSession();
    if (!sock || session.status !== 'connected') {
      throw new Error('WhatsApp is not connected. Scan the QR code in WhatsApp Settings first.');
    }
    const jid = formatJid(phone);
    await simulateHumanPresence(jid);
    await Promise.race([
      sock.sendMessage(jid, {
        document: buffer,
        mimetype: 'application/pdf',
        fileName,
        caption,
      }),
      new Promise((_, rej) =>
        setTimeout(() => rej(new Error('WhatsApp PDF send timed out. Please check connection.')), 15_000)
      ),
    ]);
    await sleep(1200 + Math.floor(Math.random() * 900));
    return { ok: true, jid };
  });
}

function getLastError() {
  return lastError;
}

module.exports = {
  restoreIfPaired,
  requestQrPairing,
  disconnectSession,
  sendMessage,
  sendDocument,
  getLastError,
};
