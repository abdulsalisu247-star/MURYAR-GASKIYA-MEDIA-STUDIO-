import React, { useEffect, useState } from 'react';
import { ShieldCheck, AlertCircle, KeyRound } from 'lucide-react';
import { apiFetch, type UserProfile } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export const AdminAuthGate: React.FC<{ onAuthenticated: () => void }> = ({ onAuthenticated }) => {
  const { user, setSession, refreshMe } = useAuth();
  const [statusLoading, setStatusLoading] = useState(true);
  const [bootstrapAvailable, setBootstrapAvailable] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Bootstrap state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('07065903330');
  // 2FA challenge state
  const [totpStep, setTotpStep] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.role === 'admin' && (!user.totp_enabled || user.totp_verified)) {
      onAuthenticated();
      return;
    }
    if (user?.role === 'admin' && user.totp_enabled && !user.totp_verified) {
      setTotpStep(true);
      setStatusLoading(false);
      return;
    }
    apiFetch<{ adminExists: boolean; bootstrapAvailable: boolean }>('/api/admin/auth/status')
      .then((res) => setBootstrapAvailable(res.bootstrapAvailable))
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, [user, onAuthenticated]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/admin/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify({ full_name: fullName, email, password, phone }),
      });
      setSession(res.token, res.user, null);
      onAuthenticated();
    } catch (err: any) {
      setError(err.message || 'Could not claim administrator account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; requires2fa: boolean; user: UserProfile }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(res.token, res.user, null);
      if (res.requires2fa) {
        setTotpStep(true);
      } else {
        onAuthenticated();
      }
    } catch (err: any) {
      setError(err.message || 'Invalid administrator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/admin/auth/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({ code: totpCode }),
      });
      await refreshMe();
      onAuthenticated();
    } catch (err: any) {
      setError(err.message || 'Invalid 6-digit code.');
    } finally {
      setSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#0B1933] flex items-center justify-center text-slate-300 text-sm">
        Checking administrator portal status...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1933] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl p-6 sm:p-8 border border-slate-200">
        <div className="flex items-center gap-2.5 text-[#0F2557]">
          <ShieldCheck className="w-6 h-6 text-[#B47B09]" />
          <span className="text-xs font-semibold tracking-wide text-[#B47B09]">Restricted Portal</span>
        </div>

        {totpStep ? (
          <>
            <h1 className="mt-2 text-2xl font-extrabold text-[#0F2557]">Two-Factor Verification</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Enter the 6-digit verification code from your authenticator app to unlock the administrator console.
            </p>
            <form onSubmit={handleVerify2fa} className="mt-6 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Authenticator Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full px-4 py-3 text-center font-mono text-2xl tracking-[0.35em] border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2557]/30"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Verifying...' : 'Verify & Enter Console'}
              </button>
            </form>
          </>
        ) : bootstrapAvailable ? (
          <>
            <h1 className="mt-2 text-2xl font-extrabold text-[#0F2557]">Initial Administrator Setup</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              No administrator account has been created yet. Complete this one-time setup to secure the portal.
              This form locks permanently immediately after submission.
            </p>
            <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Administrator Full Name"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">Administrator Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Administrator Password (min 10 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a strong password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
              >
                {submitting ? 'Securing Admin Account...' : 'Create Administrator Account'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-2 text-2xl font-extrabold text-[#0F2557]">Administrator Sign In</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Authorised Muryar Gaskiya staff only. Public administrator registration is disabled.
            </p>
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">Administrator Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
              >
                {submitting ? 'Authenticating...' : 'Sign In to Admin Console'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
