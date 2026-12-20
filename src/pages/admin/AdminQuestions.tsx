import React, { useEffect, useState } from 'react';
import { Plus, Upload, Pencil, Trash2, Download, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface Subject {
  id: number;
  name: string;
  code: string;
  question_count: number;
}

interface QuestionRow {
  id: number;
  subject_id: number;
  subject_name: string;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  source_type: 'original_practice' | 'verified_past';
  exam_year: number | null;
  difficulty: 'easy' | 'medium' | 'hard';
}

const EMPTY_FORM = {
  subject_id: 0,
  topic: '',
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A' as 'A' | 'B' | 'C' | 'D',
  explanation: '',
  source_type: 'original_practice' as 'original_practice' | 'verified_past',
  exam_year: '',
  difficulty: 'medium' as 'easy' | 'medium' | 'hard',
};

export const AdminQuestions: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [filterSubject, setFilterSubject] = useState(0);
  const [filterSource, setFilterSource] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importSubject, setImportSubject] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSubjects = async () => {
    const res = await apiFetch<{ subjects: Subject[] }>('/api/admin/subjects');
    setSubjects(res.subjects || []);
    if (res.subjects?.length && !EMPTY_FORM.subject_id) {
      setImportSubject(res.subjects[0].id);
    }
  };

  const loadQuestions = async () => {
    const qs = new URLSearchParams({
      page: String(page),
      ...(filterSubject ? { subject_id: String(filterSubject) } : {}),
      ...(filterSource ? { source_type: filterSource } : {}),
      ...(search ? { search } : {}),
    });
    const res = await apiFetch<{ questions: QuestionRow[]; total: number; totalPages: number }>(
      `/api/admin/questions?${qs.toString()}`
    );
    setQuestions(res.questions || []);
    setTotal(res.total || 0);
    setTotalPages(res.totalPages || 1);
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [page, filterSubject, filterSource]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, subject_id: filterSubject || subjects[0]?.id || 1 });
    setModalOpen(true);
    setError('');
  };

  const openEdit = (q: QuestionRow) => {
    setEditingId(q.id);
    setForm({
      subject_id: q.subject_id,
      topic: q.topic,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct_option,
      explanation: q.explanation,
      source_type: q.source_type,
      exam_year: q.exam_year ? String(q.exam_year) : '',
      difficulty: q.difficulty,
    });
    setModalOpen(true);
    setError('');
  };

  const saveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        ...form,
        exam_year: form.exam_year ? Number(form.exam_year) : null,
      };
      if (editingId) {
        await apiFetch(`/api/admin/questions/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage('Question updated successfully.');
      } else {
        await apiFetch('/api/admin/questions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage('Question added to the bank.');
      }
      setModalOpen(false);
      await loadQuestions();
      await loadSubjects();
    } catch (err: any) {
      setError(err.message || 'Could not save question.');
    } finally {
      setBusy(false);
    }
  };

  const deleteQuestion = async (id: number) => {
    try {
      await apiFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
      setMessage('Question deleted.');
      await loadQuestions();
      await loadSubjects();
    } catch (err: any) {
      setError(err.message || 'Delete failed.');
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      setError('Select a CSV or Excel (.xlsx) file to import.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      if (importSubject) fd.append('default_subject_id', String(importSubject));
      const res = await apiFetch<{ message: string }>('/api/admin/questions/import', {
        method: 'POST',
        body: fd,
      });
      setMessage(res.message);
      setImportFile(null);
      await loadQuestions();
      await loadSubjects();
    } catch (err: any) {
      setError(err.message || 'Bulk import failed.');
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    const csv = [
      'subject,topic,question_text,option_a,option_b,option_c,option_d,correct_option,explanation,source_type,exam_year,difficulty',
      'Biology,Cell Biology,"Which organelle synthesises ATP?","Ribosome","Mitochondrion","Vacuole","Lysosome",B,"Mitochondria generate cellular ATP.",original_practice,,easy',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'muryar_gaskiya_questions_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F2557]">Question Bank Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {total} matching questions · Always label verified JAMB past questions separately from original practice questions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV Template
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md hover:bg-[#163372] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Question
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="flex items-start gap-2 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Bulk CSV / Excel Import */}
      <form onSubmit={handleBulkImport} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-end gap-4">
        <div className="flex-1">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Bulk Import CSV or Excel (.xlsx)
          </label>
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:bg-slate-100 file:text-xs file:font-semibold file:text-[#0F2557]"
          />
        </div>
        <div className="w-full md:w-52">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Default Subject (if omitted)</label>
          <select
            value={importSubject}
            onChange={(e) => setImportSubject(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.question_count})
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B1933] bg-[#E8B13E] rounded-md hover:bg-[#D4941A] cursor-pointer whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" /> Import File
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={filterSubject}
          onChange={(e) => { setFilterSubject(Number(e.target.value)); setPage(1); }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
        >
          <option value={0}>All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.question_count})
            </option>
          ))}
        </select>
        <select
          value={filterSource}
          onChange={(e) => { setFilterSource(e.target.value); setPage(1); }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
        >
          <option value="">All Sources</option>
          <option value="original_practice">Original Practice</option>
          <option value="verified_past">Verified Past Question</option>
        </select>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadQuestions())}
          placeholder="Search question or topic..."
          className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white flex-1 min-w-[180px]"
        />
        <button
          type="button"
          onClick={() => { setPage(1); loadQuestions(); }}
          className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
        >
          Filter
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-left text-xs text-slate-500">
              <th className="py-3 px-4 font-semibold">Subject / Topic</th>
              <th className="py-3 px-4 font-semibold">Question</th>
              <th className="py-3 px-4 font-semibold">Answer</th>
              <th className="py-3 px-4 font-semibold">Source</th>
              <th className="py-3 px-4 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {questions.map((q) => (
              <tr key={q.id} className="align-top">
                <td className="py-3 px-4 whitespace-nowrap">
                  <p className="text-xs font-bold text-[#0F2557]">{q.subject_name}</p>
                  <p className="text-[11px] text-slate-500">{q.topic}</p>
                </td>
                <td className="py-3 px-4 text-xs text-slate-800 max-w-md">{q.question_text}</td>
                <td className="py-3 px-4 font-mono text-xs font-semibold text-emerald-700">{q.correct_option}</td>
                <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                  {q.source_type === 'verified_past'
                    ? `Verified Past${q.exam_year ? ` (${q.exam_year})` : ''}`
                    : 'Original Practice'}
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    aria-label="Edit question"
                    onClick={() => openEdit(q)}
                    className="p-1.5 text-slate-600 hover:text-[#0F2557] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete question"
                    onClick={() => deleteQuestion(q.id)}
                    className="p-1.5 text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-md disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-md disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1933]/60 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={saveQuestion} className="bg-white rounded-xl max-w-2xl w-full p-6 border border-slate-200 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F2557]">
                {editingId ? 'Edit Question' : 'Add New Question'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={form.subject_id}
                  onChange={(e) => setForm({ ...form, subject_id: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
                <input
                  type="text"
                  required
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source Classification</label>
                <select
                  value={form.source_type}
                  onChange={(e) => setForm({ ...form, source_type: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="original_practice">Original Practice Question</option>
                  <option value="verified_past">Verified Official JAMB Past</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Question Text</label>
              <textarea
                required
                rows={3}
                value={form.question_text}
                onChange={(e) => setForm({ ...form, question_text: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['a', 'b', 'c', 'd'] as const).map((k) => (
                <div key={k}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Option {k.toUpperCase()}</label>
                  <input
                    type="text"
                    required
                    value={form[`option_${k}`]}
                    onChange={(e) => setForm({ ...form, [`option_${k}`]: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Correct Option</label>
                <select
                  value={form.correct_option}
                  onChange={(e) => setForm({ ...form, correct_option: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                  <option value="D">D</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Exam Year (if past Q)</label>
                <input
                  type="number"
                  value={form.exam_year}
                  onChange={(e) => setForm({ ...form, exam_year: e.target.value })}
                  placeholder="e.g. 2023"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Explanation</label>
              <textarea
                rows={2}
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-md cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-5 py-2 text-xs font-semibold text-white bg-[#0F2557] rounded-md cursor-pointer">
                {busy ? 'Saving...' : 'Save Question'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
