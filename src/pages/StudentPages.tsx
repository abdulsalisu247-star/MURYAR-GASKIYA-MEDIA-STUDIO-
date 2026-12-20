import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, AlertCircle, CheckCircle2, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError, formatNaira } from '../lib/api';
import { StatusText } from '../components/StatusText';

// ---------- SUBJECT PRACTICE BANK (100 questions per subject) ----------
export const PracticePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<Array<{ id: number; name: string; description: string; total_questions: number; verified_past_count: number; is_compulsory: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.account_status !== 'approved') {
      navigate('/payment');
      return;
    }
    apiFetch('/api/student/dashboard')
      .then((res) => setSubjects(res.allSubjects || []))
      .catch((err) => {
        if (err instanceof ApiError && err.code === 'PAYMENT_REQUIRED') navigate('/payment');
        else setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [user, navigate]);

  const startPractice = async (subjectId: number) => {
    setStartingId(subjectId);
    setError('');
    try {
      const res = await apiFetch<{ examId: number }>('/api/exams/start', {
        method: 'POST',
        body: JSON.stringify({ exam_type: 'subject_practice', subject_id: subjectId, duration_minutes: 60 }),
      });
      navigate(`/cbt/${res.examId}`);
    } catch (err: any) {
      setError(err.message || 'Could not start practice session.');
      setStartingId(null);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <p className="text-xs font-semibold text-[#B47B09]">Subject Practice Mode</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
          Practise up to 100 questions per subject
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Every question clearly distinguishes verified official JAMB past questions from original practice questions
          written around the syllabus. Practice sessions are timed for 60 minutes with full post-submission explanations.
        </p>

        {error && (
          <div className="mt-6 flex items-center gap-2 p-3.5 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-500">Loading subject banks...</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {subjects.map((s) => (
              <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#0F2557]">{s.name}</h2>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#B47B09]">
                      {s.total_questions} Questions
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {s.verified_past_count || 0} verified past · {Math.max(0, s.total_questions - (s.verified_past_count || 0))} original practice
                  </p>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{s.description}</p>
                </div>
                <button
                  type="button"
                  disabled={startingId === s.id}
                  onClick={() => startPractice(s.id)}
                  className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-60 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {startingId === s.id ? 'Starting...' : `Practise ${s.name}`}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ---------- EXAMINATION HISTORY ----------
export const HistoryPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.account_status !== 'approved') {
      navigate('/payment');
      return;
    }
    apiFetch<{ exams: any[] }>('/api/exams')
      .then((res) => setExams(res.exams || []))
      .catch((err) => {
        if (err instanceof ApiError && err.code === 'PAYMENT_REQUIRED') navigate('/payment');
      })
      .finally(() => setLoading(false));
  }, [user, navigate]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <p className="text-xs font-semibold text-[#B47B09]">Performance Records</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
          Examination History
        </h1>

        <div className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading history...</p>
          ) : exams.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600">You have not attempted any examinations yet.</p>
              <Link to="/dashboard" className="mt-4 inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2557] rounded-md">
                Start Your First Mock Exam
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-3 px-5 font-semibold">Exam</th>
                    <th className="py-3 px-4 font-semibold">Subject Breakdown</th>
                    <th className="py-3 px-4 font-semibold">Total</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-5 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exams.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[#0F2557]">
                          {ex.exam_type === 'full_mock' ? 'Full UTME Mock' : 'Subject Practice'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {new Date(ex.started_at).toLocaleDateString()} · {ex.total_questions} Qs
                        </p>
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-600">
                        {ex.subject_scores?.length
                          ? ex.subject_scores.map((s: any) => `${s.subject_name}: ${s.score}/${s.max_score}`).join(' · ')
                          : 'Pending submission'}
                      </td>
                      <td className="py-4 px-4 font-mono tabular-nums font-semibold text-[#0F2557]">
                        {ex.total_score}/{ex.max_score}
                      </td>
                      <td className="py-4 px-4">
                        <StatusText status={ex.status} />
                      </td>
                      <td className="py-4 px-5 text-right">
                        <Link to={`/cbt/${ex.id}`} className="text-xs font-semibold text-[#1D4394] hover:underline whitespace-nowrap">
                          {ex.status === 'in_progress' ? 'Resume' : 'View Script'}
                        </Link>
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
  );
};

// ---------- REFERRAL DASHBOARD & WITHDRAWALS ----------
export const ReferralsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    apiFetch('/api/referrals/mine')
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.code === 'PAYMENT_REQUIRED') navigate('/payment');
        else setError(err.message);
      });
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.account_status !== 'approved') {
      navigate('/payment');
      return;
    }
    load();
  }, [user, navigate]);

  const copyCode = async () => {
    if (!data?.referralCode) return;
    await navigator.clipboard.writeText(data.referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const submitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/withdrawals', {
        method: 'POST',
        body: JSON.stringify({
          amount_ngn: Number(amount),
          bank_name: bankName,
          account_number: accountNumber,
          account_name: accountName,
        }),
      });
      setSuccess(res.message);
      setAmount('');
      setAccountNumber('');
      load();
    } catch (err: any) {
      setError(err.message || 'Withdrawal request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!data) {
    return <div className="max-w-5xl mx-auto py-12 px-4 text-sm text-slate-500">Loading referral dashboard...</div>;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#B47B09]">Referral Programme</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
              Invite friends & withdraw rewards
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Earn {formatNaira(data.rewardPerReferralNgn)} for each verified referral. Minimum withdrawal:{' '}
              {formatNaira(data.minWithdrawalNgn)}.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-[#0F2557] text-white px-4 py-3 rounded-lg">
            <div>
              <p className="text-[11px] text-slate-300">Your Referral Code</p>
              <p className="font-mono text-base font-semibold text-[#E8B13E]">{data.referralCode}</p>
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total Earned</p>
            <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F2557]">
              {formatNaira(data.totalEarned)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Pending / Withdrawn</p>
            <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-700">
              {formatNaira(data.totalWithdrawnOrPending)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Available Balance</p>
            <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#B47B09]">
              {formatNaira(data.availableBalance)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Withdrawal Form */}
          <form onSubmit={submitWithdrawal} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F2557]">Request Bank Withdrawal</h2>
            {error && (
              <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="flex items-start gap-2 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₦)</label>
              <input
                type="number"
                required
                min={data.minWithdrawalNgn}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Min ${data.minWithdrawalNgn}`}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name</label>
              <input
                type="text"
                required
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. OPay / GTBank / Access Bank"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">10-Digit Account Number</label>
              <input
                type="text"
                required
                pattern="\d{10}"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="0123456789"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Account Holder Name</label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Must match your bank account"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || data.availableBalance < data.minWithdrawalNgn}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Request Withdrawal'}
            </button>
          </form>

          {/* Referred Friends & Withdrawal History */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-bold text-[#0F2557]">Referred Students</h2>
              {data.referrals.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">Share your referral code to invite classmates and earn rewards.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Student</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Reward</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.referrals.map((r: any) => (
                        <tr key={r.id}>
                          <td className="py-3 pr-3 font-medium text-slate-800">{r.referred_name}</td>
                          <td className="py-3 pr-3"><StatusText status={r.status} /></td>
                          <td className="py-3 text-right font-mono tabular-nums">{formatNaira(r.reward_amount_ngn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-bold text-[#0F2557]">Withdrawal Requests</h2>
              {data.withdrawals.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No withdrawal requests submitted yet.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Bank Account</th>
                        <th className="py-2 pr-3 font-semibold">Amount</th>
                        <th className="py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.withdrawals.map((w: any) => (
                        <tr key={w.id}>
                          <td className="py-3 pr-3">
                            <p className="font-medium text-slate-800">{w.bank_name}</p>
                            <p className="text-xs font-mono text-slate-500">{w.account_number} · {w.account_name}</p>
                          </td>
                          <td className="py-3 pr-3 font-mono tabular-nums">{formatNaira(w.amount_ngn)}</td>
                          <td className="py-3">
                            <StatusText status={w.status} />
                            {w.payment_reference && <p className="text-xs font-mono text-slate-500 mt-0.5">{w.payment_reference}</p>}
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

// ---------- PREMIUM LEARNING RESOURCES ----------
export const ResourcesPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [resources, setResources] = useState<any[]>([]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.account_status !== 'approved') {
      navigate('/payment');
      return;
    }
    apiFetch('/api/resources')
      .then((res) => setResources(res.resources || []))
      .catch((err) => {
        if (err instanceof ApiError && err.code === 'PAYMENT_REQUIRED') navigate('/payment');
      });
  }, [user, navigate]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <p className="text-xs font-semibold text-[#B47B09]">Verified Student Library</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
          Premium Learning Resources
        </h1>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {resources.map((r) => (
            <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-semibold text-[#B47B09]">{r.category}</p>
              <h2 className="mt-1.5 text-lg font-bold text-[#0F2557]">{r.title}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{r.summary}</p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700 list-disc pl-5">
                {r.highlights.map((h: string) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
