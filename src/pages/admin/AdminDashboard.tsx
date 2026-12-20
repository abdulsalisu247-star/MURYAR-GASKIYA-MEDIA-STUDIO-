import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CreditCard,
  Users,
  BookOpen,
  ShieldAlert,
  Wallet,
  Settings,
  LogOut,
  Eye,
  CheckCircle2,
  XCircle,
  Download,
  AlertCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, fetchAuthorizedBlob, formatNaira } from '../../lib/api';
import { StatusText } from '../../components/StatusText';
import { AdminAuthGate } from './AdminAuth';
import { AdminQuestions } from './AdminQuestions';

type TabKey = 'overview' | 'payments' | 'students' | 'questions' | 'referrals' | 'withdrawals' | 'settings';

export const AdminDashboard: React.FC = () => {
  const { user, logout, refreshMe } = useAuth();
  const navigate = useNavigate();

  const [authed, setAuthed] = useState(
    Boolean(user?.role === 'admin' && (!user.totp_enabled || user.totp_verified))
  );
  const [tab, setTab] = useState<TabKey>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentStatus, setStudentStatus] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [referralsData, setReferralsData] = useState<{ referrals: any[]; fraudAlerts: any[] }>({ referrals: [], fraudAlerts: [] });
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [configForm, setConfigForm] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMime, setReceiptMime] = useState('');
  const [noteInputs, setNoteInputs] = useState<Record<number, string>>({});
  const [payRefInputs, setPayRefInputs] = useState<Record<number, string>>({});

  // 2FA setup state
  const [totpSetup, setTotpSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpConfirmCode, setTotpConfirmCode] = useState('');

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadTabData = async (target: TabKey) => {
    setError('');
    try {
      if (target === 'overview') {
        const res = await apiFetch('/api/admin/overview');
        setOverview(res);
      } else if (target === 'payments') {
        const res = await apiFetch<{ payments: any[] }>('/api/admin/payments');
        setPayments(res.payments || []);
      } else if (target === 'students') {
        const qs = new URLSearchParams();
        if (studentSearch) qs.set('search', studentSearch);
        if (studentStatus) qs.set('status', studentStatus);
        const res = await apiFetch<{ students: any[] }>(`/api/admin/students?${qs.toString()}`);
        setStudents(res.students || []);
      } else if (target === 'referrals') {
        const res = await apiFetch<{ referrals: any[]; fraudAlerts: any[] }>('/api/admin/referrals');
        setReferralsData(res);
      } else if (target === 'withdrawals') {
        const res = await apiFetch<{ withdrawals: any[] }>('/api/admin/withdrawals');
        setWithdrawals(res.withdrawals || []);
      } else if (target === 'settings') {
        const [cfgRes, logRes] = await Promise.all([
          apiFetch<{ config: Record<string, string> }>('/api/admin/config'),
          apiFetch<{ logs: any[] }>('/api/admin/audit-logs'),
        ]);
        setConfigForm(cfgRes.config || {});
        setAuditLogs(logRes.logs || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load data.');
    }
  };

  useEffect(() => {
    if (authed) {
      loadTabData(tab);
    }
  }, [authed, tab]);

  if (!authed) {
    return <AdminAuthGate onAuthenticated={() => setAuthed(true)} />;
  }

  const openReceipt = async (paymentId: number, mime: string) => {
    try {
      const blob = await fetchAuthorizedBlob(`/api/receipts/${paymentId}`);
      if (receiptUrl) URL.revokeObjectURL(receiptUrl);
      setReceiptMime(mime);
      setReceiptUrl(URL.createObjectURL(blob));
    } catch (err: any) {
      setError(err.message || 'Could not load receipt preview.');
    }
  };

  const handlePaymentAction = async (paymentId: number, action: 'approve' | 'reject') => {
    setError('');
    setFeedback('');
    try {
      const note = noteInputs[paymentId] || (action === 'approve' ? 'Verified on OPay statement.' : '');
      const res = await apiFetch<{ message: string }>(`/api/admin/payments/${paymentId}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ admin_notes: note }),
      });
      setFeedback(res.message);
      await loadTabData('payments');
      if (overview) loadTabData('overview');
    } catch (err: any) {
      setError(err.message || 'Action failed.');
    }
  };

  const handleStudentStatus = async (id: number, action: 'suspend' | 'reactivate') => {
    try {
      await apiFetch(`/api/admin/students/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setFeedback(`Student account ${action === 'suspend' ? 'suspended' : 'reactivated'}.`);
      loadTabData('students');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const inspectStudent = async (id: number) => {
    try {
      const res = await apiFetch(`/api/admin/students/${id}`);
      setSelectedStudent(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleReferralAction = async (id: number, action: 'approve_reward' | 'block') => {
    try {
      await apiFetch(`/api/admin/referrals/${id}/action`, { method: 'POST', body: JSON.stringify({ action }) });
      setFeedback('Referral status updated.');
      loadTabData('referrals');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleResolveAlert = async (id: number, status: 'resolved' | 'dismissed') => {
    try {
      await apiFetch(`/api/admin/fraud-alerts/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ status, resolution_notes: `Marked ${status} by administrator.` }),
      });
      setFeedback('Fraud alert updated.');
      loadTabData('referrals');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleWithdrawalAction = async (id: number, action: 'approve' | 'reject' | 'mark_paid') => {
    try {
      await apiFetch(`/api/admin/withdrawals/${id}/action`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          payment_reference: payRefInputs[id] || '',
          admin_notes: noteInputs[id] || '',
        }),
      });
      setFeedback('Withdrawal updated.');
      loadTabData('withdrawals');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/config', { method: 'PUT', body: JSON.stringify({ config: configForm }) });
      setFeedback('Examination and platform configuration saved.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const blob = await fetchAuthorizedBlob('/api/admin/backup');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `muryar_gaskiya_backup_${new Date().toISOString().slice(0, 10)}.sqlite`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback('Database backup downloaded.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const start2faSetup = async () => {
    try {
      const res = await apiFetch<{ secret: string; qrDataUrl: string }>('/api/admin/auth/2fa/setup', { method: 'POST' });
      setTotpSetup(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const confirm2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/admin/auth/2fa/confirm', {
        method: 'POST',
        body: JSON.stringify({ code: totpConfirmCode }),
      });
      setFeedback(res.message);
      setTotpSetup(null);
      setTotpConfirmCode('');
      await refreshMe();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const NAV: Array<{ key: TabKey; label: string; Icon: React.FC<{ className?: string }> }> = [
    { key: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { key: 'payments', label: 'Payments', Icon: CreditCard },
    { key: 'students', label: 'Students', Icon: Users },
    { key: 'questions', label: 'Questions', Icon: BookOpen },
    { key: 'referrals', label: 'Referrals & Fraud', Icon: ShieldAlert },
    { key: 'withdrawals', label: 'Withdrawals', Icon: Wallet },
    { key: 'settings', label: 'Security & Config', Icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0B1933] text-slate-200 shrink-0 flex flex-col">
        <div className="px-5 py-5 border-b border-slate-800">
          <p className="text-sm font-extrabold text-white tracking-tight">Muryar Gaskiya</p>
          <p className="text-xs text-[#E8B13E] mt-0.5">Administrator Console</p>
        </div>

        <nav className="flex lg:flex-col gap-1 p-3 overflow-x-auto">
          {NAV.map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => { setTab(key); setFeedback(''); setError(''); }}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#163372] text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-slate-800 hidden lg:block">
          <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-[#E8B13E] cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {error && (
          <div className="flex items-start gap-2 p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {feedback && (
          <div className="flex items-start gap-2 p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* OVERVIEW */}
        {tab === 'overview' && overview && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl font-extrabold text-[#0F2557]">Dashboard Overview</h1>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F2557] bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Backup Database
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {[
                ['Total Students', overview.metrics.totalStudents],
                ['Approved Students', overview.metrics.approvedStudents],
                ['Pending Payments', overview.metrics.pendingPayments],
                ['Rejected Payments', overview.metrics.rejectedPayments],
                ['Suspended Accounts', overview.metrics.suspendedAccounts],
                ['Total Revenue', formatNaira(overview.metrics.totalRevenue)],
                ['Exam Attempts', overview.metrics.totalExams],
                ['Active Students (30d)', overview.metrics.activeStudents],
                ['Open Fraud Alerts', overview.metrics.fraudAlertsOpen],
                ['Total Questions', overview.metrics.totalQuestions],
              ].map(([label, val]) => (
                <div key={String(label)} className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F2557]">{val}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="text-base font-bold text-[#0F2557]">Subject Bank Capacity</h2>
                <div className="mt-3 divide-y divide-slate-100 text-sm">
                  {overview.subjectCounts.map((s: any) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800">{s.name}</span>
                      <span className="font-mono tabular-nums text-xs text-slate-600">
                        {s.total_questions} total · {s.verified_past || 0} verified past
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="text-base font-bold text-[#0F2557]">Recent Activity Logs</h2>
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {overview.recentAudit.map((a: any) => (
                    <div key={a.id} className="py-2.5 flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">{a.action.replace(/_/g, ' ')}</p>
                        <p className="text-slate-500 truncate">{a.actor_name || a.actor_role} · {a.entity_type}</p>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                        {a.created_at?.slice(0, 16)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PAYMENTS VERIFICATION */}
        {tab === 'payments' && (
          <div className="space-y-5">
            <h1 className="text-2xl font-extrabold text-[#0F2557]">Payment Verification Queue</h1>
            <p className="text-xs text-slate-500">
              Always confirm the actual transaction inside the official OPay app before approving. Approval activates premium access and generates unique Registration ID + Referral Code.
            </p>

            {payments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
                No payment submissions yet.
              </div>
            ) : (
              <div className="space-y-4">
                {payments.map((p) => {
                  const hasDup = p.duplicate_ref_count > 0 || p.duplicate_receipt_count > 0;
                  return (
                    <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-base font-bold text-[#0F2557]">{p.student_name}</p>
                          <p className="text-xs text-slate-500">
                            {p.student_email} · {p.student_phone} · {p.intended_course}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 font-mono tabular-nums">
                            <span>Amount: <strong>{formatNaira(p.amount_ngn)}</strong></span>
                            <span>Ref: <strong>{p.transaction_reference}</strong></span>
                            <span>Date: {p.payment_date}</span>
                            <span>Sender: {p.sender_name}</span>
                          </div>
                          {hasDup && (
                            <p className="mt-2 text-xs font-semibold text-red-700 inline-flex items-center gap-1.5">
                              <ShieldAlert className="w-4 h-4" />
                              Warning: Duplicate reference ({p.duplicate_ref_count}) or identical receipt ({p.duplicate_receipt_count}) detected.
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusText status={p.status} />
                          <button
                            type="button"
                            onClick={() => openReceipt(p.id, p.receipt_mime)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2557] bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Receipt
                          </button>
                        </div>
                      </div>

                      {p.status !== 'approved' && (
                        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                          <input
                            type="text"
                            value={noteInputs[p.id] || ''}
                            onChange={(e) => setNoteInputs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            placeholder="Verification note (required for rejection)"
                            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p.id, 'approve')}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Activate
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p.id, 'reject')}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                      {p.admin_notes && (
                        <p className="text-xs text-slate-500">Admin note: {p.admin_notes}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STUDENTS */}
        {tab === 'students' && (
          <div className="space-y-5">
            <h1 className="text-2xl font-extrabold text-[#0F2557]">Student Database</h1>
            <div className="flex flex-wrap gap-3">
              <input
                type="search"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadTabData('students')}
                placeholder="Search name, email, phone, Reg ID..."
                className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white flex-1 min-w-[220px]"
              />
              <select
                value={studentStatus}
                onChange={(e) => setStudentStatus(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="">All Statuses</option>
                <option value="approved">Approved</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="unpaid">Unpaid</option>
                <option value="rejected">Rejected</option>
                <option value="suspended">Suspended</option>
              </select>
              <button
                type="button"
                onClick={() => loadTabData('students')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md cursor-pointer"
              >
                Search
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-3 px-4 font-semibold">Student</th>
                    <th className="py-3 px-4 font-semibold">Reg ID / Referral</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Exams</th>
                    <th className="py-3 px-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F2557]">{s.full_name}</p>
                        <p className="text-xs text-slate-500">{s.email} · {s.phone}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">
                        <div>{s.registration_id || '—'}</div>
                        <div className="text-slate-400">{s.referral_code || '—'}</div>
                      </td>
                      <td className="py-3 px-4"><StatusText status={s.account_status} /></td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs">
                        {s.exam_count} {s.best_mock_score != null ? `· Best ${s.best_mock_score}/400` : ''}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button type="button" onClick={() => inspectStudent(s.id)} className="text-xs font-semibold text-[#1D4394] hover:underline cursor-pointer">
                          Inspect
                        </button>
                        {s.account_status === 'suspended' ? (
                          <button type="button" onClick={() => handleStudentStatus(s.id, 'reactivate')} className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
                            Reactivate
                          </button>
                        ) : (
                          <button type="button" onClick={() => handleStudentStatus(s.id, 'suspend')} className="text-xs font-semibold text-red-700 hover:underline cursor-pointer">
                            Suspend
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* QUESTIONS */}
        {tab === 'questions' && <AdminQuestions />}

        {/* REFERRALS & FRAUD */}
        {tab === 'referrals' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-[#0F2557]">Referrals & Fraud Monitoring</h1>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-[#0F2557]">Flagged Alerts for Investigation</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Device or IP similarities are flagged for manual review — never treated as automatic proof of fraud.
              </p>
              {referralsData.fraudAlerts.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No fraud alerts recorded.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {referralsData.fraudAlerts.map((fa) => (
                    <div key={fa.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0F2557] uppercase">{fa.alert_type.replace(/_/g, ' ')}</span>
                          <StatusText status={fa.status} />
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{fa.description}</p>
                      </div>
                      {fa.status === 'open' && (
                        <div className="flex gap-2 shrink-0">
                          <button type="button" onClick={() => handleResolveAlert(fa.id, 'resolved')} className="px-3 py-1.5 text-xs font-semibold bg-[#0F2557] text-white rounded-md cursor-pointer">
                            Resolve
                          </button>
                          <button type="button" onClick={() => handleResolveAlert(fa.id, 'dismissed')} className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 rounded-md cursor-pointer">
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-3 px-4 font-semibold">Referrer</th>
                    <th className="py-3 px-4 font-semibold">Referred Student</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Reward</th>
                    <th className="py-3 px-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {referralsData.referrals.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-semibold text-[#0F2557]">{r.referrer_name}</p>
                        <p className="font-mono text-slate-400">{r.referral_code}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-medium text-slate-800">{r.referred_name}</p>
                        <p className="text-slate-500">{r.referred_status}</p>
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={r.status} />
                        {r.fraud_reason && <p className="text-[11px] text-[#B47B09] mt-0.5 max-w-xs">{r.fraud_reason}</p>}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs">{formatNaira(r.reward_amount_ngn)}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {r.reward_status !== 'credited' && r.reward_status !== 'paid' && r.status !== 'blocked' && (
                          <>
                            <button type="button" onClick={() => handleReferralAction(r.id, 'approve_reward')} className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
                              Credit Reward
                            </button>
                            <button type="button" onClick={() => handleReferralAction(r.id, 'block')} className="text-xs font-semibold text-red-700 hover:underline cursor-pointer">
                              Block
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* WITHDRAWALS */}
        {tab === 'withdrawals' && (
          <div className="space-y-5">
            <h1 className="text-2xl font-extrabold text-[#0F2557]">Withdrawal Requests</h1>
            {withdrawals.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
                No withdrawal requests submitted yet.
              </div>
            ) : (
              <div className="space-y-4">
                {withdrawals.map((w) => (
                  <div key={w.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-[#0F2557]">{w.student_name} · {formatNaira(w.amount_ngn)}</p>
                        <p className="text-xs font-mono text-slate-600 mt-1">
                          {w.bank_name} · {w.account_number} · {w.account_name}
                        </p>
                      </div>
                      <StatusText status={w.status} />
                    </div>
                    {w.status !== 'paid' && w.status !== 'rejected' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          value={payRefInputs[w.id] || ''}
                          onChange={(e) => setPayRefInputs((p) => ({ ...p, [w.id]: e.target.value }))}
                          placeholder="Transfer reference (to mark paid)"
                          className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                        />
                        <button type="button" onClick={() => handleWithdrawalAction(w.id, 'mark_paid')} className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md cursor-pointer">
                          Mark Paid
                        </button>
                        <button type="button" onClick={() => handleWithdrawalAction(w.id, 'reject')} className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md cursor-pointer">
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECURITY, 2FA, EXAM CONFIG & BACKUPS */}
        {tab === 'settings' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-[#0F2557]">Security, 2FA & Exam Configuration</h1>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 2FA Setup */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#0F2557]">Administrator Two-Factor Authentication</h2>
                <p className="text-xs text-slate-600">
                  Status: <strong>{user?.totp_enabled ? 'Enabled (TOTP Active)' : 'Not Yet Enabled'}</strong>
                </p>
                {!user?.totp_enabled && !totpSetup && (
                  <button
                    type="button"
                    onClick={start2faSetup}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
                  >
                    Enable TOTP 2FA
                  </button>
                )}
                {totpSetup && (
                  <form onSubmit={confirm2fa} className="space-y-4 pt-2 border-t border-slate-100">
                    <p className="text-xs text-slate-600">
                      Scan this QR code with Google Authenticator or Authy, then enter the 6-digit code below.
                    </p>
                    <img src={totpSetup.qrDataUrl} alt="2FA QR Code" className="w-44 h-44 border border-slate-200 rounded-lg" />
                    <p className="text-[11px] font-mono text-slate-500 break-all">Secret: {totpSetup.secret}</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={totpConfirmCode}
                        onChange={(e) => setTotpConfirmCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit code"
                        className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-md w-36"
                      />
                      <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md cursor-pointer">
                        Confirm & Enable
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Configurable Exam Structure */}
              <form onSubmit={handleSaveConfig} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#0F2557]">Examination & Fee Parameters</h2>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ['exam_duration_minutes', 'Exam Duration (mins)'],
                    ['english_question_count', 'English Questions'],
                    ['other_subject_question_count', 'Elective Questions'],
                    ['max_score_per_subject', 'Max Score / Subject'],
                    ['registration_fee_ngn', 'Registration Fee (₦)'],
                    ['referral_reward_ngn', 'Referral Reward (₦)'],
                    ['min_withdrawal_ngn', 'Min Withdrawal (₦)'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">{label}</label>
                      <input
                        type="number"
                        value={configForm[key] || ''}
                        onChange={(e) => setConfigForm((p) => ({ ...p, [key]: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                  ))}
                </div>
                <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md cursor-pointer">
                  Save Parameters
                </button>
              </form>
            </div>

            {/* Full Audit Log */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#0F2557]">System Audit Log</h2>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2557] border border-slate-300 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download SQLite Backup
                </button>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                    <tr className="text-left text-slate-500">
                      <th className="py-2 px-3 font-semibold">Timestamp</th>
                      <th className="py-2 px-3 font-semibold">Actor</th>
                      <th className="py-2 px-3 font-semibold">Action</th>
                      <th className="py-2 px-3 font-semibold">Entity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">{l.created_at}</td>
                        <td className="py-2 px-3 text-slate-800">{l.actor_email || l.actor_role}</td>
                        <td className="py-2 px-3 font-semibold text-[#0F2557]">{l.action}</td>
                        <td className="py-2 px-3 text-slate-600">{l.entity_type} {l.entity_id || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Protected Receipt Modal */}
      {receiptUrl && (
        <div className="fixed inset-0 z-50 bg-[#0B1933]/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <p className="text-sm font-bold text-[#0F2557]">Uploaded Payment Receipt</p>
              <button
                type="button"
                onClick={() => { URL.revokeObjectURL(receiptUrl); setReceiptUrl(null); }}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-100 flex items-center justify-center">
              {receiptMime === 'application/pdf' ? (
                <iframe src={receiptUrl} title="Receipt PDF" className="w-full h-[70vh] border-0 rounded" />
              ) : (
                <img src={receiptUrl} alt="Uploaded OPay receipt" className="max-h-[70vh] w-auto rounded shadow" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inspect Student Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-[#0B1933]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#0F2557]">{selectedStudent.student.full_name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedStudent.student.email} · {selectedStudent.student.phone} · {selectedStudent.student.registration_id || 'No Reg ID'}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedStudent(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-bold text-[#0F2557] mb-2">Payments ({selectedStudent.payments.length})</p>
              {selectedStudent.payments.map((p: any) => (
                <div key={p.id} className="text-xs py-1.5 flex justify-between border-b border-slate-50">
                  <span className="font-mono">{p.transaction_reference} · {formatNaira(p.amount_ngn)}</span>
                  <StatusText status={p.status} />
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-bold text-[#0F2557] mb-2">Examination Attempts ({selectedStudent.exams.length})</p>
              {selectedStudent.exams.map((ex: any) => (
                <div key={ex.id} className="text-xs py-1.5 flex justify-between border-b border-slate-50">
                  <span>{ex.exam_type === 'full_mock' ? 'Full Mock' : 'Practice'} · {ex.total_questions} Qs</span>
                  <span className="font-mono font-semibold">{ex.total_score}/{ex.max_score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
