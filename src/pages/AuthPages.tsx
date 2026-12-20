import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatNaira, getDeviceFingerprint, type UserProfile } from '../lib/api';

export const RegisterPage: React.FC = () => {
  const { publicInfo, setSession } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [university, setUniversity] = useState(publicInfo?.universities?.[0] || '');
  const [course, setCourse] = useState('');
  const [electives, setElectives] = useState<string[]>(['Biology', 'Chemistry', 'Physics']);
  const [referralCode, setReferralCode] = useState(params.get('ref') || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const availableElectives = useMemo(() => {
    return (publicInfo?.subjects || []).filter((s) => !s.is_compulsory && s.question_count > 0);
  }, [publicInfo]);

  const handleCourseChange = (nextCourse: string) => {
    setCourse(nextCourse);
    const match = publicInfo?.courseRecommendations.find((c) => c.course === nextCourse);
    if (match) {
      setElectives(match.subjects.filter((s) => s !== 'Use of English'));
    }
  };

  const toggleElective = (subjName: string) => {
    setElectives((prev) => {
      if (prev.includes(subjName)) return prev.filter((s) => s !== subjName);
      if (prev.length >= 3) return [...prev.slice(1), subjName];
      return [...prev, subjName];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (electives.length !== 3) {
      setError('Please select exactly 3 additional subjects alongside Use of English.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          email,
          phone,
          password,
          intended_university: university || publicInfo?.universities?.[0] || 'Other Nigerian University',
          intended_course: course || 'General Studies',
          subjects: ['Use of English', ...electives],
          referral_code: referralCode.trim() || undefined,
          device_fingerprint: getDeviceFingerprint(),
        }),
      });
      setSession(data.token, data.user, null);
      navigate('/payment');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <p className="text-xs font-semibold text-[#B47B09]">Student Registration</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
          Create your UTME preparation account
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          After registration, you will proceed to the {formatNaira(publicInfo?.business.registrationFeeNgn || 2000)}{' '}
          OPay payment verification page to unlock full CBT access.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ibrahim Musa Bello"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Phone Number (WhatsApp)</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08012345678"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password (min 8 characters)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Intended University</label>
              <select
                required
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
              >
                <option value="">Select university...</option>
                {(publicInfo?.universities || []).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Intended Course</label>
              <select
                required
                value={course}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
              >
                <option value="">Select course...</option>
                {(publicInfo?.courseRecommendations || []).map((c) => (
                  <option key={c.course} value={c.course}>
                    {c.course}
                  </option>
                ))}
                <option value="Other Course">Other Course</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <label className="text-sm font-semibold text-slate-800">UTME Examination Subjects</label>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {1 + electives.length} / 4 selected
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Use of English is compulsory (60 questions). Pick 3 additional subjects (40 questions each).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="px-3 py-2.5 text-xs font-semibold rounded-md bg-[#0F2557] text-white border border-[#0F2557]">
                Use of English
                <span className="block text-[11px] font-normal text-[#E8B13E] mt-0.5">Compulsory</span>
              </div>
              {availableElectives.map((s) => {
                const active = electives.includes(s.name);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleElective(s.name)}
                    className={`px-3 py-2.5 text-left text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FBF3DE] text-[#0F2557] border-[#D4941A]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span className="block truncate">{s.name}</span>
                    <span className="block text-[11px] font-mono tabular-nums font-normal text-slate-500 mt-0.5">
                      {s.question_count} Qs
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Referral Code <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="e.g. MGIBR1A2B3C"
              className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Continue to Payment Verification'}
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#0F2557] hover:underline">
              Sign in here
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(data.token, data.user, null);
      if (data.user.account_status === 'approved') {
        navigate('/dashboard');
      } else {
        navigate('/payment');
      }
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md">
        <p className="text-xs font-semibold text-[#B47B09]">Student Portal</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
          Sign in to your account
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Access your CBT dashboard, subject banks, examination history, or payment status.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/25 focus:border-[#0F2557]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>

          <p className="text-center text-sm text-slate-600">
            New student?{' '}
            <Link to="/register" className="font-semibold text-[#0F2557] hover:underline">
              Register for ₦2,000
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
