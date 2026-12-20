import React from 'react';
import { CheckCircle2, Clock, AlertCircle, XCircle, ShieldAlert, Ban } from 'lucide-react';

const STATUS_MAP: Record<string, { label: string; color: string; Icon: React.FC<{ className?: string }> }> = {
  approved: { label: 'Approved & Active', color: 'text-emerald-700', Icon: CheckCircle2 },
  paid: { label: 'Paid', color: 'text-emerald-700', Icon: CheckCircle2 },
  rewarded: { label: 'Reward Credited', color: 'text-emerald-700', Icon: CheckCircle2 },
  credited: { label: 'Credited', color: 'text-emerald-700', Icon: CheckCircle2 },
  pending_verification: { label: 'Pending Verification', color: 'text-[#B47B09]', Icon: Clock },
  payment_submitted: { label: 'Payment Submitted', color: 'text-[#B47B09]', Icon: Clock },
  pending: { label: 'Pending', color: 'text-[#B47B09]', Icon: Clock },
  investigating: { label: 'Under Investigation', color: 'text-[#B47B09]', Icon: ShieldAlert },
  unpaid: { label: 'Unpaid', color: 'text-slate-600', Icon: AlertCircle },
  unearned: { label: 'Awaiting Approval', color: 'text-slate-600', Icon: Clock },
  rejected: { label: 'Rejected', color: 'text-red-700', Icon: XCircle },
  blocked: { label: 'Blocked', color: 'text-red-700', Icon: Ban },
  void: { label: 'Void', color: 'text-slate-500', Icon: Ban },
  suspended: { label: 'Suspended', color: 'text-red-700', Icon: Ban },
  flagged: { label: 'Flagged for Review', color: 'text-[#B47B09]', Icon: ShieldAlert },
  open: { label: 'Open Alert', color: 'text-red-700', Icon: ShieldAlert },
  resolved: { label: 'Resolved', color: 'text-emerald-700', Icon: CheckCircle2 },
  dismissed: { label: 'Dismissed', color: 'text-slate-600', Icon: AlertCircle },
  submitted: { label: 'Submitted', color: 'text-[#0F2557]', Icon: CheckCircle2 },
  auto_submitted: { label: 'Auto-Submitted', color: 'text-[#B47B09]', Icon: Clock },
  in_progress: { label: 'In Progress', color: 'text-[#1D4394]', Icon: Clock },
};

export const StatusText: React.FC<{ status: string; className?: string }> = ({ status, className = '' }) => {
  const meta = STATUS_MAP[status] || {
    label: status.replace(/_/g, ' '),
    color: 'text-slate-700',
    Icon: AlertCircle,
  };
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.color} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="capitalize whitespace-nowrap">{meta.label}</span>
    </span>
  );
};
