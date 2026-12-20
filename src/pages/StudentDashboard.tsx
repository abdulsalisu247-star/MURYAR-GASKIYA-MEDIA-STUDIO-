import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Play, BookOpen, History, Gift, Library, Clock, AlertCircle, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatNaira, ApiError } from '../lib/api';
import { StatusText } from '../components/StatusText';

interface DashboardData {
  summary: {
    totalExams: number;
    fullMockCount: number;
    bestMockScore: number;
    avgMockScore: number;
    referralCount: number;
    availableReferralBalance: number;
  };
  examConfig: {
    durationMinutes: number;
    englishQuestionCount: number;
    otherSubjectQuestionCount: number;
    maxScorePerSubject: number;
    totalQuestions: number;
    maxTotalScore: number;
  };
  inProgressExam: {
    id: number;
    exam_type: string;
    total_questions: number;
    duration_minutes: number;
    expires_at: string;
  } | null;
  selectedSubjects: Array<{ id: number; code: string; name: string; total_questions: number; is_compulsory: number }>;
  allSubjects: Array<{ id: number; code: string; name: string; total_questions: number; is_compulsory: number }>;
  subjectPerformance: Array<{ subject_name: string; correct: number; total: number; attempts: number; accuracy: number }>;
  recentExams: Array<{
    id: number;
    exam_type: string;
    total_questions: number;
    total_score: number;
    max_score: number;
    status: string;
    submitted_at: string;
    subject_scores: Array<{ subject_name: string; score: number; max_score: number }>;
  }>;
}

export const StudentDashboard: React.FC = () => {
  const { user, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [editingSubjects, setEditingSubjects] = useState(false);
  const [draftElectives, setDraftElectives] = useState<string[]>([]);
  const [savingSubjects, setSavingSubjects] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<DashboardData>('/api/student/dashboard');
      setData(res);
      setDraftElectives(
        res.selectedSubjects.filter((s) => !s.is_compulsory).map((s) => s.name)
      );
    } catch (err: any) {
      if (err instanceof ApiError && err.code === 'PAYMENT_REQUIRED') {
        navigate('/payment');
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login');
        return;
      }
      setError(err.message || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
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
    if (user.account_status !== 'approved') {
      navigate('/payment');
      return;
    }
    load();
  }, [user?.account_status]);

  const startFullMock = async () => {
    setError('');
    setStarting(true);
    try {
      const res = await apiFetch<{ examId: number }>('/api/exams/start', {
        method: 'POST',
        body: JSON.stringify({ exam_type: 'full_mock' }),
      });
      navigate(`/cbt/${res.examId}`);
    } catch (err: any) {
      setError(err.message || 'Could not start mock examination.');
      setStarting(false);
    }
  };

  const toggleDraftElective = (name: string) => {
    setDraftElectives((prev) => {
      if (prev.includes(name)) return prev.filter((s) => s !== name);
      if (prev.length >= 3) return [...prev.slice(1), name];
      return [...prev, name];
    });
  };

  const saveSubjects = async () => {
    if (draftElectives.length !== 3) {
      setError('Select exactly 3 elective subjects alongside Use of English.');
      return;
    }
    setSavingSubjects(true);
    setError('');
    try {
      await apiFetch('/api/student/subjects', {
        method: 'PUT',
        body: JSON.stringify({ subjects: ['Use of English', ...draftElectives] }),
      });
      await refreshMe();
      setEditingSubjects(false);
      await load();
    } catch (err: any) {
      setError(err.message || 'Could not update subjects.');
    } finally {
      setSavingSubjects(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-8 w-64 bg-slate-200 rounded animate-pulse" />
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data || !user) return null;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#B47B09]">
              Verified Candidate · <span className="font-mono">{user.registration_id}</span>
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F2557]">
              Welcome back, {user.full_name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {user.intended_course} · {user.intended_university}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/practice"
              className="px-4 py-2.5 text-sm font-semibold text-[#0F2557] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Subject Practice
            </Link>
            <button
              type="button"
              onClick={startFullMock}
              disabled={starting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {starting
                ? 'Preparing 180 Questions...'
                : `Start Full Mock (${data.examConfig.totalQuestions} Qs)`}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Resume In-Progress Exam */}
        {data.inProgressExam && (
          <div className="p-5 bg-[#FBF3DE] border border-[#D4941A]/50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#B47B09] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#0F2557]">Unfinished examination in progress</p>
                <p className="text-xs text-slate-700 mt-0.5">
                  {data.inProgressExam.exam_type === 'full_mock' ? 'Full UTME Mock' : 'Subject Practice'} ·{' '}
                  {data.inProgressExam.total_questions} questions · {data.inProgressExam.duration_minutes} minutes
                </p>
              </div>
            </div>
            <Link
              to={`/cbt/${data.inProgressExam.id}`}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] whitespace-nowrap text-center"
            >
              Resume Exam
            </Link>
          </div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Best Full Mock</p>
            <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
              {data.summary.bestMockScore}
              <span className="text-sm text-slate-400">/{data.examConfig.maxTotalScore}</span>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Average Mock Score</p>
            <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
              {data.summary.avgMockScore}
              <span className="text-sm text-slate-400">/{data.examConfig.maxTotalScore}</span>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Completed Attempts</p>
            <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2557]">
              {data.summary.totalExams}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Referral Balance</p>
            <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#B47B09]">
              {formatNaira(data.summary.availableReferralBalance)}
            </p>
          </div>
        </div>

        {/* Main 2-column content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Subject Combination & Quick Nav */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F2557]">Your UTME Combination</h2>
                <button
                  type="button"
                  onClick={() => setEditingSubjects((p) => !p)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4394] hover:underline cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {editingSubjects ? 'Cancel' : 'Change'}
                </button>
              </div>

              {!editingSubjects ? (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.selectedSubjects.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">
                          {s.is_compulsory
                            ? `${data.examConfig.englishQuestionCount} Qs in full mock`
                            : `${data.examConfig.otherSubjectQuestionCount} Qs in full mock`}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600">{s.total_questions} bank</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-xs text-slate-500">Use of English is compulsory. Pick 3 subjects:</p>
                  <div className="grid grid-cols-2 gap-2">
                    {data.allSubjects
                      .filter((s) => !s.is_compulsory)
                      .map((s) => {
                        const active = draftElectives.includes(s.name);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => toggleDraftElective(s.name)}
                            className={`px-3 py-2 text-left text-xs font-semibold rounded-md border cursor-pointer ${
                              active
                                ? 'bg-[#FBF3DE] border-[#D4941A] text-[#0F2557]'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            {s.name}
                          </button>
                        );
                      })}
                  </div>
                  <button
                    type="button"
                    disabled={savingSubjects}
                    onClick={saveSubjects}
                    className="w-full py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
                  >
                    {savingSubjects ? 'Saving...' : 'Save Subject Combination'}
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 divide-y divide-slate-100">
              <Link to="/practice" className="py-3 first:pt-0 flex items-center justify-between text-sm font-semibold text-[#0F2557] hover:text-[#1D4394]">
                <span className="inline-flex items-center gap-2.5"><BookOpen className="w-4 h-4 text-[#B47B09]" /> Subject Practice Bank (100 Qs)</span>
                <span className="text-xs text-slate-400">Open</span>
              </Link>
              <Link to="/history" className="py-3 flex items-center justify-between text-sm font-semibold text-[#0F2557] hover:text-[#1D4394]">
                <span className="inline-flex items-center gap-2.5"><History className="w-4 h-4 text-[#B47B09]" /> Examination History & Scripts</span>
                <span className="text-xs text-slate-400">Open</span>
              </Link>
              <Link to="/referrals" className="py-3 flex items-center justify-between text-sm font-semibold text-[#0F2557] hover:text-[#1D4394]">
                <span className="inline-flex items-center gap-2.5"><Gift className="w-4 h-4 text-[#B47B09]" /> Referrals & Withdrawals</span>
                <span className="text-xs font-mono text-slate-500">{user.referral_code}</span>
              </Link>
              <Link to="/resources" className="py-3 last:pb-0 flex items-center justify-between text-sm font-semibold text-[#0F2557] hover:text-[#1D4394]">
                <span className="inline-flex items-center gap-2.5"><Library className="w-4 h-4 text-[#B47B09]" /> Premium Study Guides</span>
                <span className="text-xs text-slate-400">Open</span>
              </Link>
            </div>
          </div>

          {/* Performance Chart & Recent Exams */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-bold text-[#0F2557]">Subject Accuracy Analysis</h2>
              {data.subjectPerformance.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  Complete your first mock exam or subject practice to view accuracy by subject.
                </p>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.subjectPerformance} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="subject_name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        formatter={(value: any) => [`${value}%`, 'Accuracy']}
                        contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                      />
                      <Bar dataKey="accuracy" fill="#0F2557" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F2557]">Recent Examinations</h2>
                <Link to="/history" className="text-xs font-semibold text-[#1D4394] hover:underline">
                  View all
                </Link>
              </div>
              {data.recentExams.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No completed examinations yet. Start a mock exam above.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                        <th className="py-2 pr-4 font-semibold">Type</th>
                        <th className="py-2 pr-4 font-semibold">Score</th>
                        <th className="py-2 pr-4 font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentExams.map((ex) => (
                        <tr key={ex.id}>
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-800">
                              {ex.exam_type === 'full_mock' ? 'Full UTME Mock' : 'Subject Practice'}
                            </p>
                            <p className="text-xs text-slate-500">{ex.total_questions} questions</p>
                          </td>
                          <td className="py-3 pr-4 font-mono tabular-nums font-semibold text-[#0F2557]">
                            {ex.total_score}/{ex.max_score}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusText status={ex.status} />
                          </td>
                          <td className="py-3 text-right">
                            <Link
                              to={`/cbt/${ex.id}`}
                              className="text-xs font-semibold text-[#1D4394] hover:underline whitespace-nowrap"
                            >
                              Review Script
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
      </div>
    </div>
  );
};
