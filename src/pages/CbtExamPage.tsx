import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, Clock, CheckCircle2, XCircle, AlertCircle, WifiOff, Cloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../lib/api';

interface ExamMeta {
  id: number;
  exam_type: 'full_mock' | 'subject_practice';
  duration_minutes: number;
  total_questions: number;
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
  status: 'in_progress' | 'submitted' | 'auto_submitted';
  total_score: number;
  max_score: number;
  subject_scores: Array<{
    subject_id: number;
    subject_name: string;
    total: number;
    answered: number;
    correct: number;
    score: number;
    max_score: number;
    percentage: number;
  }>;
  server_now: string;
}

interface ExamQuestion {
  order_index: number;
  question_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  selected_option: 'A' | 'B' | 'C' | 'D' | null;
  is_flagged: number;
  is_correct: number | null;
  correct_option?: 'A' | 'B' | 'C' | 'D';
  explanation?: string;
  source_type: 'original_practice' | 'verified_past';
  exam_year: number | null;
  difficulty: string;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const CbtExamPage: React.FC = () => {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const draftKey = `mg_cbt_draft_${examId}`;

  const [exam, setExam] = useState<ExamMeta | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncState, setSyncState] = useState<'saved' | 'saving' | 'offline'>('saved');
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect' | 'flagged'>('all');

  const pendingSyncRef = useRef<Map<number, { question_id: number; selected_option?: string | null; is_flagged?: boolean }>>(
    new Map()
  );

  const loadExam = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ exam: ExamMeta; questions: ExamQuestion[] }>(`/api/exams/${examId}`);
      let loadedQs = res.questions;

      // Merge any unsynced local draft answers recovered from temporary disconnect
      if (res.exam.status === 'in_progress') {
        try {
          const rawDraft = localStorage.getItem(draftKey);
          if (rawDraft) {
            const draft = JSON.parse(rawDraft) as Record<string, { selected_option?: 'A' | 'B' | 'C' | 'D' | null; is_flagged?: boolean }>;
            const updates: Array<{ question_id: number; selected_option?: string | null; is_flagged?: boolean }> = [];
            loadedQs = loadedQs.map((q) => {
              const d = draft[String(q.question_id)];
              if (!d) return q;
              updates.push({ question_id: q.question_id, ...d });
              return {
                ...q,
                selected_option: d.selected_option !== undefined ? d.selected_option : q.selected_option,
                is_flagged: d.is_flagged !== undefined ? (d.is_flagged ? 1 : 0) : q.is_flagged,
              };
            });
            if (updates.length > 0) {
              apiFetch(`/api/exams/${examId}/answers-batch`, {
                method: 'PUT',
                body: JSON.stringify({ updates }),
              })
                .then(() => localStorage.removeItem(draftKey))
                .catch(() => setSyncState('offline'));
            }
          }
        } catch {
          // ignore draft parse errors
        }
      } else {
        localStorage.removeItem(draftKey);
      }

      setExam(res.exam);
      setQuestions(loadedQs);

      const serverNow = new Date(res.exam.server_now).getTime();
      const expiresAt = new Date(res.exam.expires_at).getTime();
      setSecondsLeft(Math.max(0, Math.floor((expiresAt - serverNow) / 1000)));
    } catch (err: any) {
      if (err instanceof ApiError && err.code === 'PAYMENT_REQUIRED') {
        navigate('/payment');
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login');
        return;
      }
      setError(err.message || 'Could not load examination.');
    } finally {
      setLoading(false);
    }
  }, [examId, draftKey, navigate]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    loadExam();
  }, [loadExam, user, navigate]);

  const flushPendingOffline = useCallback(async () => {
    if (pendingSyncRef.current.size === 0 || !exam || exam.status !== 'in_progress') return;
    const updates = Array.from(pendingSyncRef.current.values());
    try {
      setSyncState('saving');
      await apiFetch(`/api/exams/${examId}/answers-batch`, {
        method: 'PUT',
        body: JSON.stringify({ updates }),
      });
      pendingSyncRef.current.clear();
      localStorage.removeItem(draftKey);
      setSyncState('saved');
    } catch {
      setSyncState('offline');
    }
  }, [exam, examId, draftKey]);

  useEffect(() => {
    const onOnline = () => {
      flushPendingOffline();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushPendingOffline]);

  const submitExam = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    setConfirmSubmit(false);
    try {
      if (pendingSyncRef.current.size > 0) {
        await apiFetch(`/api/exams/${examId}/answers-batch`, {
          method: 'PUT',
          body: JSON.stringify({ updates: Array.from(pendingSyncRef.current.values()) }),
        }).catch(() => {});
        pendingSyncRef.current.clear();
      }
      await apiFetch(`/api/exams/${examId}/submit`, { method: 'POST' });
      localStorage.removeItem(draftKey);
      await loadExam();
    } catch (err: any) {
      setError(err.message || 'Submission failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }, [examId, draftKey, loadExam, submitting]);

  // Countdown timer & auto-submit at 00:00
  useEffect(() => {
    if (!exam || exam.status !== 'in_progress') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          submitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [exam?.status, submitExam]);

  const saveDraftLocally = (qid: number, patch: { selected_option?: 'A' | 'B' | 'C' | 'D' | null; is_flagged?: boolean }) => {
    try {
      const cur = JSON.parse(localStorage.getItem(draftKey) || '{}');
      cur[String(qid)] = { ...(cur[String(qid)] || {}), ...patch };
      localStorage.setItem(draftKey, JSON.stringify(cur));
    } catch {
      // ignore storage quota
    }
  };

  const handleSelectOption = async (opt: 'A' | 'B' | 'C' | 'D') => {
    const q = questions[activeIndex];
    if (!q || !exam || exam.status !== 'in_progress') return;

    setQuestions((prev) =>
      prev.map((item, idx) => (idx === activeIndex ? { ...item, selected_option: opt } : item))
    );
    saveDraftLocally(q.question_id, { selected_option: opt });
    pendingSyncRef.current.set(q.question_id, {
      ...(pendingSyncRef.current.get(q.question_id) || { question_id: q.question_id }),
      selected_option: opt,
    });

    try {
      setSyncState('saving');
      await apiFetch(`/api/exams/${examId}/answer`, {
        method: 'PUT',
        body: JSON.stringify({ question_id: q.question_id, selected_option: opt }),
      });
      pendingSyncRef.current.delete(q.question_id);
      if (pendingSyncRef.current.size === 0) {
        localStorage.removeItem(draftKey);
      }
      setSyncState('saved');
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        await loadExam();
        return;
      }
      setSyncState('offline');
    }
  };

  const handleToggleFlag = async () => {
    const q = questions[activeIndex];
    if (!q || !exam || exam.status !== 'in_progress') return;
    const nextFlag = q.is_flagged !== 1;
    setQuestions((prev) =>
      prev.map((item, idx) => (idx === activeIndex ? { ...item, is_flagged: nextFlag ? 1 : 0 } : item))
    );
    saveDraftLocally(q.question_id, { is_flagged: nextFlag });

    try {
      await apiFetch(`/api/exams/${examId}/answer`, {
        method: 'PUT',
        body: JSON.stringify({ question_id: q.question_id, is_flagged: nextFlag }),
      });
    } catch {
      pendingSyncRef.current.set(q.question_id, {
        ...(pendingSyncRef.current.get(q.question_id) || { question_id: q.question_id }),
        is_flagged: nextFlag,
      });
      setSyncState('offline');
    }
  };

  // Distinct subject tabs in order
  const subjectsList = useMemo(() => {
    const map = new Map<number, { subject_id: number; subject_name: string; startIndex: number; count: number; answered: number }>();
    questions.forEach((q, idx) => {
      const existing = map.get(q.subject_id);
      if (!existing) {
        map.set(q.subject_id, {
          subject_id: q.subject_id,
          subject_name: q.subject_name,
          startIndex: idx,
          count: 1,
          answered: q.selected_option ? 1 : 0,
        });
      } else {
        existing.count += 1;
        if (q.selected_option) existing.answered += 1;
      }
    });
    return Array.from(map.values());
  }, [questions]);

  const currentQuestion = questions[activeIndex];
  const answeredCount = questions.filter((q) => q.selected_option !== null).length;
  const flaggedCount = questions.filter((q) => q.is_flagged === 1).length;

  const currentSubjectQuestions = useMemo(() => {
    if (!currentQuestion) return [];
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter((item) => item.q.subject_id === currentQuestion.subject_id);
  }, [questions, currentQuestion]);

  // Keyboard shortcuts for fast CBT operation (A/B/C/D, ArrowLeft/Right, F to flag)
  useEffect(() => {
    if (!exam || exam.status !== 'in_progress') return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmSubmit) return;
      const key = e.key.toUpperCase();
      if (['A', 'B', 'C', 'D'].includes(key)) {
        handleSelectOption(key as 'A' | 'B' | 'C' | 'D');
      } else if (e.key === 'ArrowRight' || key === 'N') {
        setActiveIndex((i) => Math.min(questions.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || key === 'P') {
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (key === 'F') {
        handleToggleFlag();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-16 px-4 text-center text-sm text-slate-500">
        Loading examination workspace...
      </div>
    );
  }

  if (error && !exam) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <div className="p-5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">{error}</p>
            <Link to="/dashboard" className="inline-block mt-3 text-[#0F2557] font-semibold underline">
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!exam) return null;

  // ---------- POST-SUBMISSION RESULTS & SCRIPT REVIEW ----------
  if (exam.status !== 'in_progress') {
    const filteredReview = questions.filter((q) => {
      if (reviewFilter === 'incorrect') return q.is_correct !== 1;
      if (reviewFilter === 'flagged') return q.is_flagged === 1;
      return true;
    });

    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="bg-[#0F2557] text-white rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-[#E8B13E]">
                {exam.exam_type === 'full_mock' ? 'Official UTME Mock Score Report' : 'Subject Practice Report'}
                {exam.status === 'auto_submitted' ? ' · Auto-Submitted on Time Expiry' : ''}
              </p>
              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">
                {user?.full_name}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Answered {answeredCount} of {exam.total_questions} questions
              </p>
            </div>
            <div className="md:text-right">
              <p className="text-xs text-slate-300">Total Aggregate Score</p>
              <p className="font-mono tabular-nums text-4xl sm:text-5xl font-semibold text-[#E8B13E]">
                {exam.total_score}
                <span className="text-xl text-slate-300">/{exam.max_score}</span>
              </p>
            </div>
          </div>

          {/* Individual Subject Scores */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {exam.subject_scores.map((s) => (
              <div key={s.subject_id} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-sm font-bold text-[#0F2557]">{s.subject_name}</p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F2557]">
                  {s.score}
                  <span className="text-sm text-slate-400">/{s.max_score}</span>
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {s.correct}/{s.total} correct · {s.percentage}%
                </p>
              </div>
            ))}
          </div>

          {/* Filter & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
              {([
                ['all', `All (${questions.length})`],
                ['incorrect', `Missed (${questions.filter((q) => q.is_correct !== 1).length})`],
                ['flagged', `Flagged (${flaggedCount})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReviewFilter(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    reviewFilter === key ? 'bg-white text-[#0F2557] shadow-sm' : 'text-slate-600 hover:text-[#0F2557]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Link to="/history" className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">
                Exam History
              </Link>
              <Link to="/dashboard" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372]">
                Back to Dashboard
              </Link>
            </div>
          </div>

          {/* Detailed Question Review */}
          <div className="space-y-4">
            {filteredReview.map((q) => {
              const correct = q.is_correct === 1;
              return (
                <div key={q.question_id} className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Q{q.order_index + 1} · {q.subject_name} · {q.topic}
                    </span>
                    <span>
                      {q.source_type === 'verified_past'
                        ? `Verified JAMB Past Question${q.exam_year ? ` (${q.exam_year})` : ''}`
                        : 'Original Practice Question'}
                    </span>
                  </div>
                  <p className="mt-2.5 text-base font-semibold text-slate-900">{q.question_text}</p>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                    {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                      const val = q[`option_${letter.toLowerCase()}` as keyof ExamQuestion] as string;
                      const isRight = q.correct_option === letter;
                      const isChosen = q.selected_option === letter;
                      let cls = 'border-slate-200 bg-white text-slate-700';
                      if (isRight) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold';
                      else if (isChosen && !isRight) cls = 'border-red-400 bg-red-50 text-red-900';
                      return (
                        <div key={letter} className={`px-3.5 py-2.5 rounded-md border flex items-start gap-2 ${cls}`}>
                          <span className="font-mono font-semibold">{letter}.</span>
                          <span className="flex-1">{val}</span>
                          {isRight && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />}
                          {isChosen && !isRight && <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />}
                        </div>
                      );
                    })}
                  </div>
                  <p className={`mt-3 text-xs font-semibold ${correct ? 'text-emerald-700' : 'text-red-700'}`}>
                    {correct
                      ? 'Correct answer selected.'
                      : q.selected_option
                        ? `Your answer: ${q.selected_option} · Correct answer: ${q.correct_option}`
                        : `Unanswered · Correct answer: ${q.correct_option}`}
                  </p>
                  {q.explanation && (
                    <p className="mt-2 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5">
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------- ACTIVE CBT EXAMINATION INTERFACE ----------
  const isUrgent = secondsLeft <= 600;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Compact Sticky CBT Header (≤ 15% mobile viewport) */}
      <div className="sticky top-0 z-30 bg-[#0B1933] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm font-extrabold truncate">
              {exam.exam_type === 'full_mock' ? 'UTME Mock CBT' : currentQuestion?.subject_name}
            </span>
            <span className="hidden sm:inline text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap">
              {answeredCount}/{exam.total_questions} answered
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-300">
              {syncState === 'offline' ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-[#E8B13E]" /> Saved locally
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" /> {syncState === 'saving' ? 'Saving...' : 'Auto-saved'}
                </>
              )}
            </span>

            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-mono tabular-nums text-sm font-semibold ${
                isUrgent ? 'bg-red-600 text-white' : 'bg-white/10 text-[#E8B13E]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatClock(secondsLeft)}
            </div>

            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              className="px-3.5 py-1.5 text-xs font-semibold text-[#0B1933] bg-[#E8B13E] rounded-md hover:bg-[#D4941A] transition-colors whitespace-nowrap cursor-pointer"
            >
              Submit Exam
            </button>
          </div>
        </div>

        {/* Subject Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto pb-2">
          {subjectsList.map((s) => {
            const active = currentQuestion?.subject_id === s.subject_id;
            return (
              <button
                key={s.subject_id}
                type="button"
                onClick={() => setActiveIndex(s.startIndex)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white text-[#0F2557]' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {s.subject_name}{' '}
                <span className="font-mono tabular-nums opacity-75">
                  ({s.answered}/{s.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main CBT Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-8 flex flex-col">
          {currentQuestion && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 text-xs text-slate-500">
                <span>
                  Question{' '}
                  <strong className="font-mono tabular-nums text-[#0F2557]">{activeIndex + 1}</strong> of{' '}
                  <span className="font-mono tabular-nums">{exam.total_questions}</span> · {currentQuestion.topic}
                </span>
                <span>
                  {currentQuestion.source_type === 'verified_past'
                    ? `Verified Past Question${currentQuestion.exam_year ? ` · ${currentQuestion.exam_year}` : ''}`
                    : 'Original Practice Question'}
                </span>
              </div>

              <p className="mt-6 text-base sm:text-lg font-semibold text-slate-900 leading-relaxed">
                {currentQuestion.question_text}
              </p>

              <div className="mt-6 space-y-3">
                {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                  const text = currentQuestion[`option_${letter.toLowerCase()}` as keyof ExamQuestion] as string;
                  const chosen = currentQuestion.selected_option === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => handleSelectOption(letter)}
                      className={`w-full min-h-[48px] px-4 py-3 text-left rounded-lg border flex items-start gap-3 transition-colors cursor-pointer ${
                        chosen
                          ? 'bg-[#0F2557] border-[#0F2557] text-white'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-[#0F2557]/60 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`font-mono text-sm font-semibold w-6 h-6 rounded flex items-center justify-center shrink-0 ${
                          chosen ? 'bg-[#E8B13E] text-[#0B1933]' : 'bg-slate-100 text-[#0F2557]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm sm:text-base leading-snug pt-0.5">{text}</span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Footer */}
              <div className="mt-8 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={handleToggleFlag}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-md border transition-colors cursor-pointer ${
                    currentQuestion.is_flagged === 1
                      ? 'bg-[#FBF3DE] border-[#D4941A] text-[#B47B09]'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="w-4 h-4" />
                  {currentQuestion.is_flagged === 1 ? 'Flagged' : 'Flag for Review'}
                </button>

                <button
                  type="button"
                  disabled={activeIndex === questions.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-3 hidden sm:block text-[11px] text-slate-400">
                Keyboard shortcuts: A–D select option · Left/Right navigate · F flag question
              </p>
            </>
          )}
        </div>

        {/* Question Palette */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-sm font-bold text-[#0F2557]">{currentQuestion?.subject_name} Navigator</p>
          <p className="mt-1 text-xs text-slate-500">
            Answered: {answeredCount} · Remaining: {exam.total_questions - answeredCount} · Flagged: {flaggedCount}
          </p>

          <div className="mt-4 grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 xl:grid-cols-6 gap-2">
            {currentSubjectQuestions.map(({ q, idx }, localPos) => {
              const isCurrent = idx === activeIndex;
              const isAnswered = q.selected_option !== null;
              const isFlagged = q.is_flagged === 1;
              let cls = 'bg-white border-slate-300 text-slate-700 hover:border-[#0F2557]';
              if (isFlagged) cls = 'bg-[#FBF3DE] border-[#D4941A] text-[#0F2557]';
              else if (isAnswered) cls = 'bg-[#0F2557] border-[#0F2557] text-white';
              if (isCurrent) cls += ' ring-2 ring-[#E8B13E] ring-offset-1';
              return (
                <button
                  key={q.question_id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`h-9 rounded-md border font-mono tabular-nums text-xs font-semibold transition-colors cursor-pointer ${cls}`}
                >
                  {localPos + 1}
                </button>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#0F2557] inline-block" /> Answered
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-white border border-slate-300 inline-block" /> Unanswered
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#FBF3DE] border border-[#D4941A] inline-block" /> Flagged
            </span>
          </div>
        </div>
      </div>

      {/* Confirm Submit Modal (replaces window.confirm) */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-[#0B1933]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 border border-slate-200">
            <h2 className="text-lg font-bold text-[#0F2557]">Submit examination now?</h2>
            <p className="mt-2 text-sm text-slate-600">
              You have answered <strong className="font-mono">{answeredCount}</strong> of{' '}
              <strong className="font-mono">{exam.total_questions}</strong> questions
              {exam.total_questions - answeredCount > 0 && (
                <> ({exam.total_questions - answeredCount} left unanswered)</>
              )}
              . Once submitted, marking is final and cannot be reversed.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submitExam}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
              >
                {submitting ? 'Marking...' : 'Yes, Submit Exam'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
