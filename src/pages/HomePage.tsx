import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Copy, MessageCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatNaira } from '../lib/api';

const HERO_IMG = '/src/assets/images/hero_jamb_students_1797801339135.jpg';
const CBT_IMG = '/src/assets/images/cbt_exam_hall_1797801339392.jpg';
const CAMPUS_IMG = '/src/assets/images/university_campus_1797801338189.jpg';
const BOOKS_IMG = '/src/assets/images/study_notebooks_1797801340134.jpg';

const FAQS = [
  {
    q: 'Does uploading a payment receipt immediately unlock CBT access?',
    a: 'No. For fairness and security, access to mock examinations, subject banks, and performance analytics is granted only after an administrator verifies your actual ₦2,000 OPay transfer against bank records.',
  },
  {
    q: 'How is the full JAMB UTME CBT examination structured?',
    a: 'Each full mock simulation includes 60 Use of English questions plus 40 questions each from your 3 selected subjects — 180 questions total, timed strictly for 120 minutes, and scored out of 400 marks (100 per subject).',
  },
  {
    q: 'Are the questions official JAMB past questions?',
    a: 'No question is falsely labelled. Every question in the bank clearly states whether it is an Original Practice Question written around the official JAMB syllabus or a Verified Official Past Question uploaded by an administrator.',
  },
  {
    q: 'What happens if my internet connection drops during an exam?',
    a: 'Answers are autosaved both to the server and temporarily in your browser draft buffer. When connectivity resumes, pending selections sync automatically so you do not lose your work.',
  },
  {
    q: 'How does the referral reward programme work?',
    a: 'Every approved student receives a unique referral code. When a referred friend registers and completes verified ₦2,000 payment, you earn a reward balance eligible for bank withdrawal once you reach the minimum threshold. Self-referrals and duplicate accounts are automatically blocked or flagged for review.',
  },
];

export const HomePage: React.FC = () => {
  const { publicInfo } = useAuth();
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const biz = publicInfo?.business;
  const cfg = publicInfo?.examConfig;
  const accountNo = biz?.accountNumber || '7065903330';
  const fee = biz?.registrationFeeNgn || 2000;
  const subjects = publicInfo?.subjects || [];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(accountNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] text-[#0F172A]">
      {/* HERO SPLIT */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-[#B47B09]">
                MURYAR GASKIYA JAMB SUCCESS · UTME 2026 Preparation
              </p>
              <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0F2557] leading-[1.12] max-w-2xl">
                Prepare for UTME with real 180-question CBT simulations.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Train under authentic 120-minute examination conditions, practise up to 100 syllabus questions per
                subject, and track every subject score out of 100 — unlocked after verified {formatNaira(fee)} registration.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] transition-colors whitespace-nowrap"
                >
                  Register for {formatNaira(fee)}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center px-5 py-3 text-sm font-semibold text-[#0F2557] bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  Student Login
                </Link>
              </div>

              <p className="mt-5 text-xs text-slate-500">
                Verified OPay transfer required before premium access activates · One-time {formatNaira(fee)} fee
              </p>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full min-h-[280px] sm:min-h-[360px] lg:min-h-full rounded-xl overflow-hidden bg-[#0F2557] border border-slate-200">
                <img
                  src={HERO_IMG}
                  alt="Nigerian students preparing for JAMB UTME with laptops in a modern library"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column exam structure row */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
                {cfg?.totalQuestions || 180}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-600">Questions per Full Mock</p>
              <p className="text-xs text-slate-500">60 English + 40 × 3 Electives</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
                {cfg?.durationMinutes || 120} min
              </p>
              <p className="mt-1 text-sm font-medium text-slate-600">Strict CBT Countdown</p>
              <p className="text-xs text-slate-500">Auto-submit on expiry</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
                {cfg?.maxTotalScore || 400}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-600">Maximum UTME Score</p>
              <p className="text-xs text-slate-500">100 marks per subject</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
                {publicInfo?.stats.totalQuestions || 800}+
              </p>
              <p className="mt-1 text-sm font-medium text-slate-600">Seeded Question Bank</p>
              <p className="text-xs text-slate-500">100 questions in 8 core subjects</p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#B47B09]">Built for Serious Candidates</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
            Every tool required to move from practice to admission.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 rounded-xl overflow-hidden bg-slate-200 border border-slate-200 min-h-[280px]">
            <img
              src={CBT_IMG}
              alt="Student taking a computer-based examination in a modern centre"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col justify-center divide-y divide-slate-200">
            <div className="py-5 first:pt-0">
              <h3 className="text-lg font-bold text-[#0F2557]">01. Authentic Four-Subject UTME Engine</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Use of English is compulsory with 60 questions, paired with 3 subjects matching your intended university
                course at 40 questions each. Navigate one question at a time, flag uncertain items, and review explanations after marking.
              </p>
            </div>
            <div className="py-5">
              <h3 className="text-lg font-bold text-[#0F2557]">02. Offline-Resilient Answer Saving</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Temporary network drops happen during study sessions. Selections save automatically to both server and
                local recovery cache, syncing cleanly the moment your connection returns.
              </p>
            </div>
            <div className="py-5">
              <h3 className="text-lg font-bold text-[#0F2557]">03. Subject Mastery & Transparent Sources</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Practise up to 100 questions per subject at your own pace. Every item explicitly distinguishes verified
                official JAMB past questions from original syllabus practice questions.
              </p>
            </div>
            <div className="py-5 last:pb-0">
              <h3 className="text-lg font-bold text-[#0F2557]">04. Performance Tracking & History</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Every completed exam records individual subject scores out of 100, aggregate total out of 400, accuracy
                trends, and full question-by-question answer review.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SUBJECT BANKS */}
      <section id="subjects" className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#B47B09]">400-Question Subject-Bank Capacity</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
                Full banks across core UTME combinations.
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Choose any 4-subject combination matching Medicine, Engineering, Law, Social Sciences, or Management.
                Full mock examinations draw 60 English + 40 elective questions randomly from each 100-question bank.
              </p>
              <div className="mt-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]">
                <img
                  src={BOOKS_IMG}
                  alt="Science and English academic textbooks with notebook and calculator"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              {subjects.filter((s) => s.question_count > 0).map((subj) => (
                <div key={subj.id} className="pb-5 border-b border-slate-200">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-bold text-[#0F2557]">{subj.name}</h3>
                    <span className="font-mono tabular-nums text-xs font-medium text-[#B47B09] whitespace-nowrap">
                      {subj.question_count} Qs
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {subj.is_compulsory ? 'Compulsory · 60 in mock' : 'Elective · 40 in mock'}
                  </p>
                  <p className="mt-2 text-sm text-slate-600 leading-snug">{subj.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* OFFICIAL PAYMENT DETAILS */}
      <section id="payment" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#B47B09]">Official Registration Fee</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
              One-time verified {formatNaira(fee)} access.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              To protect platform integrity and reward serious learners, all premium CBT simulations, subject banks,
              analytics, and referral earnings require administrator verification of your actual transfer.
            </p>

            <ol className="mt-8 space-y-4 text-sm text-slate-700">
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-semibold text-[#B47B09]">01</span>
                <span>Create your student account with your intended university, course, and 4 UTME subjects.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-semibold text-[#B47B09]">02</span>
                <span>Transfer exactly {formatNaira(fee)} to the official OPay account shown beside this guide.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-semibold text-[#B47B09]">03</span>
                <span>Upload your receipt on the payment page and optionally forward it on WhatsApp for quick checking.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-semibold text-[#B47B09]">04</span>
                <span>Once verified by the administrator, your Registration ID, referral code, and full CBT access activate.</span>
              </li>
            </ol>
          </div>

          <div className="lg:col-span-6 bg-[#0F2557] text-white rounded-xl p-6 sm:p-8 border border-[#163372]">
            <p className="text-xs font-semibold tracking-wide text-[#E8B13E]">Official Payment Account</p>
            <p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">
              {biz?.businessName || 'MURYAR GASKIYA JAMB SUCCESS'}
            </p>

            <div className="mt-6 divide-y divide-white/15 border-y border-white/15 text-sm">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="text-slate-300">Payment Method</span>
                <span className="font-semibold text-white">{biz?.paymentMethod || 'OPay'}</span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="text-slate-300">Account Number</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-lg font-semibold text-[#E8B13E]">{accountNo}</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="text-slate-300">Account Name</span>
                <span className="font-semibold text-white">{biz?.accountName || 'ABDULKARIM SALISU'}</span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="text-slate-300">Registration Fee</span>
                <span className="font-mono tabular-nums text-lg font-semibold text-white">{formatNaira(fee)}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link
                to="/register"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B1933] bg-[#E8B13E] rounded-md hover:bg-[#D4941A] transition-colors"
              >
                Register & Pay
              </Link>
              <a
                href={biz?.whatsappLink || 'https://wa.me/2347065903330'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white border border-white/25 rounded-md hover:bg-white/10 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Send Receipt on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* CAMPUS BANNER + REFERRALS */}
      <section className="relative bg-[#0B1933] text-white overflow-hidden">
        <img
          src={CAMPUS_IMG}
          alt="Modern Nigerian university campus courtyard at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-[#E8B13E]">Referral Reward Programme</p>
            <h2 className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              Invite classmates and earn {formatNaira(biz?.referralRewardNgn || 500)} per verified registration.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
              After your account is approved, you receive a personal referral code. Earn rewards whenever a classmate
              completes verified payment. Withdraw straight to your Nigerian bank account from{' '}
              {formatNaira(biz?.minWithdrawalNgn || 1000)}. All referrals are protected by anti-fraud checks blocking
              self-referrals and duplicate reward claims.
            </p>
          </div>
          <div className="lg:col-span-5 lg:text-right">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0B1933] bg-[#E8B13E] rounded-md hover:bg-[#D4941A] transition-colors"
            >
              Get Started Today
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <p className="text-xs font-semibold text-[#B47B09]">Frequently Asked Questions</p>
        <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
          Clear answers before you register.
        </h2>

        <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-base font-semibold text-[#0F2557]">{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && <p className="pb-5 text-sm text-slate-600 leading-relaxed max-w-3xl">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
