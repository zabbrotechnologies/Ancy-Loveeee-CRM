import React from 'react';
import { CheckCircle2, Clock, AlertCircle, ShieldAlert } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const normalized = status.toLowerCase();

  if (
    normalized === 'completed' ||
    normalized === 'in stock' ||
    normalized === 'connected' ||
    normalized === 'sent' ||
    normalized === 'settled'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2FB872]/15 px-2.5 py-0.5 text-xs font-semibold text-[#1E8F57]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>{status}</span>
      </span>
    );
  }

  if (
    normalized === 'balance due' ||
    normalized === 'due soon' ||
    normalized === 'low stock' ||
    normalized === 'qr_pending' ||
    normalized === 'pending'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC5B5]/25 px-2.5 py-0.5 text-xs font-semibold text-[#FF501E]">
        <Clock className="h-3.5 w-3.5" />
        <span>{status === 'qr_pending' ? 'Awaiting Scan' : status}</span>
      </span>
    );
  }

  if (normalized === 'blocked') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/12 px-2.5 py-0.5 text-xs font-semibold text-red-600">
        <ShieldAlert className="h-3.5 w-3.5" />
        <span>Blocked</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/12 px-2.5 py-0.5 text-xs font-semibold text-red-600">
      <AlertCircle className="h-3.5 w-3.5" />
      <span>{status}</span>
    </span>
  );
};
