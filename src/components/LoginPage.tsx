import React, { useState } from 'react';
import { Lock, Mail, AlertCircle } from 'lucide-react';
import { api } from '../api';
import type { AdminUser } from '../types';

interface LoginPageProps {
  onSuccess: (admin: AdminUser, token: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess }) => {
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(adminId, password);
      onSuccess(res.admin, res.token);
      setAdminId('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ambient-canvas flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-10 text-[#0F0F11]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="ambient-orb-1 absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full opacity-75 blur-[90px]"
          style={{ background: 'radial-gradient(circle, rgba(247,192,168,0.95) 0%, rgba(248,214,198,0.45) 55%, transparent 75%)' }}
        />
        <div
          className="ambient-orb-2 absolute -bottom-28 right-0 h-[520px] w-[520px] rounded-full opacity-65 blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(247,192,168,0.85) 0%, rgba(169,158,235,0.28) 55%, transparent 78%)' }}
        />
      </div>
      <div className="glass-panel animate-modal-pop relative z-10 w-full max-w-md rounded-[28px] p-2">
        <div className="glass-inner rounded-[22px] p-6 sm:p-7">
          <div className="flex items-center gap-3.5 pb-6">
            <img
              src="/favicon.png"
              alt="Ancy Loveeee CRM"
              className="h-11 w-11 rounded-2xl border border-white object-cover"
            />
            <div>
              <h1 className="text-xl font-medium tracking-tight text-[#0F0F11]">
                Ancy Loveeee CRM
              </h1>
              <p className="text-xs font-medium text-[#7D7D84]">Sign in to access Billing CRM</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="admin-id-input"
                className="mb-1.5 block text-xs font-medium text-[#55555C]"
              >
                Admin ID
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D7D84]" />
                <input
                  id="admin-id-input"
                  type="text"
                  required
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Enter your administrator ID"
                  className="glass-input w-full rounded-full py-2.5 pl-10 pr-4 text-sm outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="mb-1.5 block text-xs font-medium text-[#55555C]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D7D84]" />
                <input
                  id="admin-password-input"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="glass-input w-full rounded-full py-2.5 pl-10 pr-4 text-sm outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="pill-press mt-2 w-full rounded-full bg-[#0F0F11] px-5 py-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In to CRM'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
