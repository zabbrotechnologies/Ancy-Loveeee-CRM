import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  CheckCircle2,
  PowerOff,
  Send,
  AlertCircle,
  Smartphone,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api';
import type { WhatsAppLog, WhatsAppSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface WhatsAppSettingsViewProps {
  session: WhatsAppSession | null;
  logs: WhatsAppLog[];
  onRefresh: () => Promise<void>;
}

export const WhatsAppSettingsView: React.FC<WhatsAppSettingsViewProps> = ({
  session,
  logs,
  onRefresh,
}) => {
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState(
    'DollShop Boutique: Transactional WhatsApp channel verification.'
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Render real WhatsApp Web QR when Baileys emits qr_data
  useEffect(() => {
    let active = true;
    if (session?.status === 'qr_pending' && session.qr_data) {
      QRCode.toDataURL(session.qr_data, { width: 240, margin: 1 })
        .then((url: string) => {
          if (active) setQrImageUrl(url);
        })
        .catch(() => {
          if (active) setQrImageUrl(null);
        });
    } else {
      setQrImageUrl(null);
    }
    return () => {
      active = false;
    };
  }, [session?.status, session?.qr_data]);

  // Poll status while qr_pending so QR appears and flips to connected automatically on scan
  useEffect(() => {
    if (session?.status !== 'qr_pending') return;
    const timer = setInterval(() => {
      onRefresh().catch(() => {});
    }, 2000);
    return () => clearInterval(timer);
  }, [session?.status, onRefresh]);

  const handleGenerateQr = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      await api.generateWhatsappQr();
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to start WhatsApp QR pairing.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      await api.disconnectWhatsapp();
      await onRefresh();
      setFeedback({
        type: 'success',
        text: 'WhatsApp session disconnected. Automated dispatches are now gated.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to disconnect.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!testPhone.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a recipient WhatsApp phone number.' });
      return;
    }
    setBusy(true);
    try {
      await api.sendWhatsappTest(testPhone.trim(), testMessage);
      await onRefresh();
      setFeedback({
        type: 'success',
        text: 'WhatsApp message delivered.',
      });
    } catch (err) {
      await onRefresh();
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Dispatch failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const status = session?.status || 'disconnected';

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="alert"
          className={`glass-panel flex items-start gap-2 rounded-[20px] px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-[#2FB872]/15 text-[#1E8F57]'
              : 'bg-red-500/10 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {session?.error && status !== 'connected' && (
        <div className="glass-panel flex items-start gap-2 rounded-[20px] bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>WhatsApp connection notice: {session.error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* QR Pairing & Session Card */}
        <div className="glass-panel rounded-[26px] p-5">
          <div className="flex items-center justify-between border-b border-white/80 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#0F0F11] text-white">
                <Smartphone className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-[#0F0F11]">WhatsApp QR Linking</h2>
                <p className="text-xs text-[#7D7D84]">
                  Scan the live WhatsApp Web QR code with Linked Devices
                </p>
              </div>
            </div>
            <StatusBadge
              status={
                status === 'connected'
                  ? 'Connected'
                  : status === 'qr_pending'
                  ? 'qr_pending'
                  : 'Disconnected'
              }
            />
          </div>

          <div className="mt-5">
            {status === 'disconnected' && (
              <div className="glass-inner flex flex-col items-center rounded-[22px] p-6 text-center">
                <QrCode className="h-10 w-10 text-[#7D7D84]" />
                <p className="mt-3 text-sm font-semibold text-[#0F0F11]">
                  No WhatsApp Account Linked
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#7D7D84]">
                  Generate a live QR code and scan it from WhatsApp → Linked Devices on your phone.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateQr}
                  className="pill-press mt-4 inline-flex items-center gap-2 rounded-full bg-[#0F0F11] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Generate Pairing QR</span>
                </button>
              </div>
            )}

            {status === 'qr_pending' && (
              <div className="glass-inner flex flex-col items-center rounded-[22px] p-6 text-center">
                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt="WhatsApp pairing QR code"
                    className="h-52 w-52 rounded-2xl border border-white bg-white p-2"
                  />
                ) : (
                  <div className="flex h-52 w-52 flex-col items-center justify-center gap-2 rounded-2xl bg-white text-xs text-[#7D7D84]">
                    <RefreshCw className="h-5 w-5 animate-spin text-[#F0643C]" />
                    <span>Connecting to WhatsApp...</span>
                  </div>
                )}
                <p className="mt-3 text-xs text-[#7D7D84]">
                  Open WhatsApp on your phone → Linked Devices → Link a Device and scan this QR.
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGenerateQr}
                    className="glass-inner pill-press inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#0F0F11]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Refresh QR</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDisconnect}
                    className="glass-inner pill-press inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-red-600"
                  >
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
            )}

            {status === 'connected' && (
              <div className="space-y-4">
                <div className="rounded-[20px] bg-[#2FB872]/15 p-4 text-xs text-[#1E8F57]">
                  <p className="font-semibold">
                    Connected Number: {session?.phone_number || 'Active Linked Device'}
                  </p>
                  <p className="mt-1">
                    Last connected:{' '}
                    {session?.last_connected_at
                      ? new Date(session.last_connected_at).toLocaleString()
                      : 'Active'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDisconnect}
                  className="glass-inner pill-press inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-500/10"
                >
                  <PowerOff className="h-3.5 w-3.5" />
                  <span>Disconnect WhatsApp</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Real Message Dispatch Test */}
        <div className="space-y-5">
          <form onSubmit={handleSendTest} className="glass-panel rounded-[26px] p-5">
            <h3 className="text-lg font-medium text-[#0F0F11]">Test WhatsApp Dispatch</h3>
            <p className="mt-0.5 text-xs text-[#7D7D84]">
              Sends a real WhatsApp message only when a device is linked via QR
            </p>
            <div className="mt-4 space-y-3">
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Enter recipient WhatsApp number"
                className="glass-input w-full rounded-full px-4 py-2.5 text-xs outline-none"
              />
              <input
                type="text"
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                placeholder="Transactional message"
                className="glass-input w-full rounded-full px-4 py-2.5 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="pill-press inline-flex items-center gap-1.5 rounded-full bg-[#F0643C] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send Test Message</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Audit Trail */}
      <div className="glass-panel rounded-[26px] p-5">
        <div className="border-b border-white/80 pb-3.5">
          <h2 className="text-lg font-medium text-[#0F0F11]">
            WhatsApp Audit Trail ({logs.length})
          </h2>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/80 text-[#7D7D84]">
              <tr>
                <th className="pb-3 pr-4">Type</th>
                <th className="pb-3 pr-4">Phone</th>
                <th className="pb-3 pr-4">Message</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="whitespace-nowrap py-3 pr-4 font-semibold capitalize text-[#0F0F11]">
                    {log.type.replace('_', ' ')}
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4 text-[#0F0F11]">{log.phone}</td>
                  <td className="py-3 pr-4 text-[#55555C]">{log.message}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={log.status} />
                  </td>
                  <td className="whitespace-nowrap py-3 text-[#7D7D84]">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#7D7D84]">
                    No WhatsApp message logs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
