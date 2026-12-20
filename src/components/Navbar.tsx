import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = location.pathname === '/';

  const handleNavClick = (sectionId: string) => {
    setMobileOpen(false);
    if (!isHome) {
      navigate('/');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const primaryAction = () => {
    if (user?.role === 'admin') {
      return (
        <Link
          to="/admin"
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] transition-colors whitespace-nowrap shrink-0"
        >
          Admin Console
        </Link>
      );
    }
    if (user?.role === 'student') {
      if (user.account_status === 'approved') {
        return (
          <Link
            to="/dashboard"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] transition-colors whitespace-nowrap shrink-0"
          >
            Dashboard
          </Link>
        );
      }
      return (
        <Link
          to="/payment"
          className="px-4 py-2 text-xs font-semibold text-[#0B1933] bg-[#E8B13E] rounded-md hover:bg-[#D4941A] transition-colors whitespace-nowrap shrink-0"
        >
          Verify Payment
        </Link>
      );
    }
    return (
      <Link
        to="/register"
        className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] transition-colors whitespace-nowrap shrink-0"
      >
        Register Now
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F2557] whitespace-nowrap shrink-0"
        >
          Muryar Gaskiya
        </Link>

        {/* Zone 2: 4-5 clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {user?.role === 'student' && user.account_status === 'approved' ? (
            <>
              <Link to="/dashboard" className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0">
                Overview
              </Link>
              <Link to="/practice" className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0">
                Subjects
              </Link>
              <Link to="/history" className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0">
                History
              </Link>
              <Link to="/referrals" className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0">
                Referrals
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('features')}
                className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('subjects')}
                className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Subjects
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('payment')}
                className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Payment
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('faq')}
                className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                FAQ
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign Out
                </button>
              ) : (
                <Link to="/login" className="hover:text-[#0F2557] transition-colors whitespace-nowrap shrink-0">
                  Login
                </Link>
              )}
            </>
          )}
        </nav>

        {/* Zone 3: Single primary action (+ mobile menu toggle) */}
        <div className="flex items-center gap-3 shrink-0">
          {primaryAction()}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-md text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {user?.role === 'student' && user.account_status === 'approved' ? (
            <>
              <Link onClick={() => setMobileOpen(false)} to="/dashboard" className="block py-2 text-sm font-medium text-slate-700">
                Dashboard Overview
              </Link>
              <Link onClick={() => setMobileOpen(false)} to="/practice" className="block py-2 text-sm font-medium text-slate-700">
                Subject Practice
              </Link>
              <Link onClick={() => setMobileOpen(false)} to="/history" className="block py-2 text-sm font-medium text-slate-700">
                Examination History
              </Link>
              <Link onClick={() => setMobileOpen(false)} to="/referrals" className="block py-2 text-sm font-medium text-slate-700">
                Referrals & Withdrawals
              </Link>
              <Link onClick={() => setMobileOpen(false)} to="/resources" className="block py-2 text-sm font-medium text-slate-700">
                Learning Resources
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="block w-full text-left py-2 text-sm font-semibold text-red-700"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => handleNavClick('features')} className="block w-full text-left py-2 text-sm font-medium text-slate-700">
                Features
              </button>
              <button type="button" onClick={() => handleNavClick('subjects')} className="block w-full text-left py-2 text-sm font-medium text-slate-700">
                Subject Banks
              </button>
              <button type="button" onClick={() => handleNavClick('payment')} className="block w-full text-left py-2 text-sm font-medium text-slate-700">
                Payment Details
              </button>
              <button type="button" onClick={() => handleNavClick('faq')} className="block w-full text-left py-2 text-sm font-medium text-slate-700">
                FAQ
              </button>
              {user ? (
                <button type="button" onClick={handleLogout} className="block w-full text-left py-2 text-sm font-semibold text-red-700">
                  Sign Out
                </button>
              ) : (
                <>
                  <Link onClick={() => setMobileOpen(false)} to="/login" className="block py-2 text-sm font-medium text-slate-700">
                    Student Login
                  </Link>
                  <Link onClick={() => setMobileOpen(false)} to="/admin" className="block py-2 text-sm font-medium text-slate-500">
                    Administrator Portal
                  </Link>
                </>
              )}
            </>
          )}
        </div>
      )}
    </header>
  );
};
