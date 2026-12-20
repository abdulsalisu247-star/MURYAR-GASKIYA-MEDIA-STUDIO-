import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, MessageCircle, Upload, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatNaira, type PaymentRecord } from '../lib/api';
import { StatusText } from '../components/StatusText';

export const PaymentPage: React.FC = () => {
  const { user, publicInfo, refreshMe } = useAuth();
  const navigate = useNavigate();

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [copied, setCopied] = useState(false);
  const [senderName, setSenderName] = useState(user?.full_name || '');
  const [txRef, setTxRef] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const biz = publicInfo?.business;
  const accountNo = biz?.accountNumber || '7065903330';
  const fee = biz?.registrationFeeNgn || 2000;

  const loadPayments = async () => {
    try {
      const res = await apiFetch<{ payments: PaymentRecord[] }>('/api/payments/mine');
      setPayments(res.payments || []);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role === 'admin') {
      navigate('/admin');
      return;
    }
    loadPayments();
    refreshMe();
  }, []);

  if (!user) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(accountNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!file) {
      setError('Please select your OPay payment receipt (JPG, PNG, or PDF).');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('sender_name', senderName);
      fd.append('transaction_reference', txRef);
      fd.append('payment_date', paymentDate);
      fd.append('amount_ngn', String(fee));
      fd.append('receipt', file);

      const res = await apiFetch<{ message: string }>('/api/payments/submit', {
        method: 'POST',
        body: fd,
      });
      setSuccess(res.message);
      setTxRef('');
      setFile(null);
      await loadPayments();
      await refreshMe();
    } catch (err: any) {
      setError(err.message || 'Could not submit payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Hello MURYAR GASKIYA JAMB SUCCESS, I have transferred ₦${fee.toLocaleString()} for UTME CBT registration.\nName: ${user.full_name}\nEmail: ${user.email}\nPhone: ${user.phone}${txRef ? `\nRef: ${txRef}` : ''}`
  );
  const whatsappUrl = `${biz?.whatsappLink || 'https://wa.me/2347065903330'}?text=${whatsappMessage}`;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#B47B09]">Registration Payment Gate</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
              Complete your {formatNaira(fee)} verification
            </h1>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">Account Status</p>
            <StatusText status={user.account_status} className="mt-1" />
          </div>
        </div>

        {/* Approved Banner */}
        {user.account_status === 'approved' && (
          <div className="mt-6 p-6 bg-white border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[#0F2557]">Your account is verified and active</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Registration ID: <span className="font-mono font-semibold">{user.registration_id}</span>
                  {user.referral_code && (
                    <>
                      {' · '}Referral Code: <span className="font-mono font-semibold">{user.referral_code}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <Link
              to="/dashboard"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] whitespace-nowrap text-center"
            >
              Open Student Dashboard
            </Link>
          </div>
        )}

        {/* Pending Verification Banner */}
        {user.account_status === 'pending_verification' && (
          <div className="mt-6 p-5 bg-[#FBF3DE] border border-[#D4941A]/40 rounded-xl flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#B47B09] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#0F2557]">Payment awaiting administrator verification</p>
              <p className="mt-1 text-sm text-slate-700">
                Your receipt is queued for checking against the official OPay statement. Premium CBT features remain
                locked until the administrator verifies the actual transfer and approves your account.
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Official Account Card */}
          <div className="lg:col-span-5 bg-[#0F2557] text-white rounded-xl p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#E8B13E]">Transfer Exact Fee To</p>
              <p className="mt-1 text-lg font-extrabold">{biz?.businessName || 'MURYAR GASKIYA JAMB SUCCESS'}</p>
            </div>

            <div className="divide-y divide-white/15 border-y border-white/15 text-sm">
              <div className="py-3 flex justify-between gap-3">
                <span className="text-slate-300">Payment Method</span>
                <span className="font-semibold">{biz?.paymentMethod || 'OPay'}</span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-300">Account Number</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-base font-semibold text-[#E8B13E]">{accountNo}</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              <div className="py-3 flex justify-between gap-3">
                <span className="text-slate-300">Account Name</span>
                <span className="font-semibold">{biz?.accountName || 'ABDULKARIM SALISU'}</span>
              </div>
              <div className="py-3 flex justify-between gap-3">
                <span className="text-slate-300">Amount Due</span>
                <span className="font-mono tabular-nums text-base font-semibold">{formatNaira(fee)}</span>
              </div>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#0B1933] bg-[#E8B13E] rounded-md hover:bg-[#D4941A] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Send Receipt via WhatsApp
            </a>

            <p className="text-xs text-slate-300 leading-relaxed">
              Need help? Call or WhatsApp {biz?.whatsappNumber || '07065903330'} or email{' '}
              {biz?.contactEmail || 'ABDULSALISU247@gmail.com'}.
            </p>
          </div>

          {/* Receipt Upload Form */}
          <div className="lg:col-span-7 space-y-6">
            {user.account_status !== 'approved' && (
              <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
                <h2 className="text-lg font-bold text-[#0F2557]">Submit payment receipt</h2>
                <p className="text-xs text-slate-500">
                  Note: Premium access is never granted from a screenshot alone. An administrator checks the actual
                  OPay transaction before activating your account.
                </p>

                {error && (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{success}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Sender Account Name</label>
                    <input
                      type="text"
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Name on sending bank account"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">Transfer Date</label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    OPay Transaction Reference / Session ID
                  </label>
                  <input
                    type="text"
                    required
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder="e.g. 2612201234567890"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Upload Payment Receipt (JPG, PNG, or PDF · max 5 MB)
                  </label>
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#0F2557] rounded-lg px-4 py-6 cursor-pointer transition-colors bg-slate-50/70">
                    <Upload className="w-5 h-5 text-[#0F2557]" />
                    <span className="text-sm font-medium text-slate-700">
                      {file ? file.name : 'Choose receipt image or PDF document'}
                    </span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                      className="sr-only"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting Receipt...' : 'Submit Payment for Verification'}
                </button>
              </form>
            )}

            {/* Payment Submissions History */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-[#0F2557]">Submission History</h3>
              {payments.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No payment receipts submitted yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                        <th className="py-2 pr-4 font-semibold">Reference</th>
                        <th className="py-2 pr-4 font-semibold">Amount</th>
                        <th className="py-2 pr-4 font-semibold">Date</th>
                        <th className="py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-800">{p.transaction_reference}</td>
                          <td className="py-3 pr-4 font-mono tabular-nums">{formatNaira(p.amount_ngn)}</td>
                          <td className="py-3 pr-4 text-xs text-slate-600">{p.payment_date}</td>
                          <td className="py-3">
                            <StatusText status={p.status} />
                            {p.admin_notes && (
                              <p className="text-xs text-slate-500 mt-1">{p.admin_notes}</p>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
