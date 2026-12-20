import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Footer: React.FC = () => {
  const { publicInfo } = useAuth();
  const biz = publicInfo?.business;

  return (
    <footer className="bg-[#0B1933] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <p className="text-base font-extrabold text-white tracking-tight">
            {biz?.businessName || 'MURYAR GASKIYA JAMB SUCCESS'}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 max-w-sm">
            Structured UTME computer-based examination preparation built for Nigerian university aspirants.
            All premium study banks require verified payment confirmation before access is granted.
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-white">Official Payment & Contact</p>
          <div className="mt-3 space-y-1.5 text-sm text-slate-300">
            <p>Payment Method: {biz?.paymentMethod || 'OPay'}</p>
            <p className="font-mono tabular-nums">Account No: {biz?.accountNumber || '7065903330'}</p>
            <p>Account Name: {biz?.accountName || 'ABDULKARIM SALISU'}</p>
            <p>WhatsApp / Call: {biz?.whatsappNumber || '07065903330'}</p>
            <p>Email: {biz?.contactEmail || 'ABDULSALISU247@gmail.com'}</p>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-white">Platform Links</p>
          <div className="mt-3 flex flex-col space-y-2 text-sm">
            <Link to="/register" className="text-slate-300 hover:text-[#E8B13E] transition-colors w-fit">
              Student Registration
            </Link>
            <Link to="/login" className="text-slate-300 hover:text-[#E8B13E] transition-colors w-fit">
              Student Login
            </Link>
            <a
              href={biz?.whatsappLink || 'https://wa.me/2347065903330'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 hover:text-[#E8B13E] transition-colors w-fit"
            >
              WhatsApp Receipt Confirmation
            </a>
            <Link to="/admin" className="text-slate-400 hover:text-white transition-colors w-fit">
              Administrator Portal
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} MURYAR GASKIYA JAMB SUCCESS. All rights reserved.</p>
          <p>Original practice questions are clearly distinguished from verified official JAMB past questions.</p>
        </div>
      </div>
    </footer>
  );
};
