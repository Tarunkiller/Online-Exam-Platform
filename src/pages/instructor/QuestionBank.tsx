import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Question, Subject, QuestionType, DifficultyLevel } from '../../types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { useAuth } from '../../context/AuthContext';
import {
  HelpCircle,
  Plus,
  Search,
  Trash2,
  CheckCircle2,
  XCircle,
  X,
  Check,
} from 'lucide-react';

const DEFAULT_CODING_TEST_CASES = JSON.stringify([
  { input: '2\n3\n', expected_output: '5\n', is_sample: true },
  { input: '10\n15\n', expected_output: '25\n', is_sample: false },
], null, 2);

export const QuestionBank: React.FC = () => {
  const { role } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [diffFilter, setDiffFilter] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteQuestionId, setDeleteQuestionId] = useState<number | null>(null);

  const [form, setForm] = useState<{
    subject_id: number;
    question_text: string;
    question_type: QuestionType;
    topic: string;
    difficulty: DifficultyLevel;
    default_marks: number;
    negative_marks: number;
    explanation: string;
    options: { option_key: string; option_text: string; is_correct: boolean }[];
    coding_config: {
      languages: ('python' | 'java')[];
      starter_code: Record<string, string>;
      test_cases: { input: string; expected_output: string; is_sample: boolean }[];
    };
  }>({
    subject_id: 1,
    question_text: '',
    question_type: 'mcq',
    topic: '',
    difficulty: 'medium',
    default_marks: 5,
    negative_marks: 1,
    explanation: '',
    options: [
      { option_key: 'A', option_text: '', is_correct: true },
      { option_key: 'B', option_text: '', is_correct: false },
      { option_key: 'C', option_text: '', is_correct: false },
      { option_key: 'D', option_text: '', is_correct: false },
    ],
    coding_config: {
      languages: ['python', 'java'],
      starter_code: {
        python: '',
        java: '',
      },
      test_cases: [],
    },
  });
  const [codingTestCasesText, setCodingTestCasesText] = useState(DEFAULT_CODING_TEST_CASES);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchQuestions = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await api.getQuestions({
        subject_id: subjectFilter ? Number(subjectFilter) : undefined,
        question_type: typeFilter || undefined,
        difficulty: diffFilter || undefined,
        search: searchTerm || undefined,
      });
      setQuestions(data);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load questions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadSubjects = async () => {
      const data = await api.getSubjects();
      setSubjects(data);
      if (data.length > 0 && !form.subject_id) {
        setForm((prev) => ({ ...prev, subject_id: data[0].id }));
      }
    };
    loadSubjects();
  }, []);

  useEffect(() => {
    fetchQuestions();
  }, [subjectFilter, typeFilter, diffFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchQuestions();
  };

  const handleTypeChange = (type: QuestionType) => {
    let opts = form.options;
    if (type === 'true_false') {
      opts = [
        { option_key: 'A', option_text: 'True', is_correct: true },
        { option_key: 'B', option_text: 'False', is_correct: false },
      ];
    } else if (type === 'short_answer' || type === 'coding') {
      opts = [];
    } else if (opts.length < 4) {
      opts = [
        { option_key: 'A', option_text: '', is_correct: true },
        { option_key: 'B', option_text: '', is_correct: false },
        { option_key: 'C', option_text: '', is_correct: false },
        { option_key: 'D', option_text: '', is_correct: false },
      ];
    }
    setForm({ ...form, question_type: type, options: opts });
  };

  const handleOptionCorrectToggle = (index: number) => {
    if (form.question_type === 'mcq' || form.question_type === 'true_false') {
      // Single correct option
      setForm({
        ...form,
        options: form.options.map((opt, i) => ({ ...opt, is_correct: i === index })),
      });
    } else {
      // Multiple select
      setForm({
        ...form,
        options: form.options.map((opt, i) =>
          i === index ? { ...opt, is_correct: !opt.is_correct } : opt
        ),
      });
    }
  };

  const handleOptionTextChange = (index: number, text: string) => {
    setForm({
      ...form,
      options: form.options.map((opt, i) => (i === index ? { ...opt, option_text: text } : opt)),
    });
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validation
    if (form.question_type === 'mcq' || form.question_type === 'multiple_select' || form.question_type === 'true_false') {
      const hasCorrect = form.options.some((o) => o.is_correct);
      if (!hasCorrect) {
        setFormError('Please select at least one correct option.');
        return;
      }
      const hasEmptyText = form.options.some((o) => !o.option_text.trim());
      if (hasEmptyText) {
        setFormError('All options must have non-empty text.');
        return;
      }
    }

    try {
      let codingConfig = undefined;
      if (form.question_type === 'coding') {
        try {
          codingConfig = { ...form.coding_config, test_cases: JSON.parse(codingTestCasesText) };
        } catch {
          setFormError('Coding test cases must be valid JSON.');
          return;
        }
      }
      await api.createQuestion({
        ...form,
        options: form.question_type === 'coding' || form.question_type === 'short_answer' ? [] : form.options,
        coding_config: codingConfig,
      });
      setIsModalOpen(false);
      setForm({
        subject_id: subjects[0]?.id || 1,
        question_text: '',
        question_type: 'mcq',
        topic: '',
        difficulty: 'medium',
        default_marks: 5,
        negative_marks: 1,
        explanation: '',
        options: [
          { option_key: 'A', option_text: '', is_correct: true },
          { option_key: 'B', option_text: '', is_correct: false },
          { option_key: 'C', option_text: '', is_correct: false },
          { option_key: 'D', option_text: '', is_correct: false },
        ],
        coding_config: form.coding_config,
      });
      setCodingTestCasesText(DEFAULT_CODING_TEST_CASES);
      fetchQuestions();
    } catch (err: any) {
      setFormError(err.message || 'Failed to create question');
    }
  };

  const handleDelete = async () => {
    if (!deleteQuestionId) return;
    try {
      await api.deleteQuestion(deleteQuestionId);
      setQuestions((prev) => prev.filter((q) => q.id !== deleteQuestionId));
      setDeleteQuestionId(null);
    } catch (e: any) {
      alert(e.message || 'Failed to delete question');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {role === 'super_admin' ? 'Question Bank Repository' : 'My Question Bank'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {role === 'super_admin'
              ? 'Administrator view of questions created by all instructors.'
              : 'Your questions are private to your instructor account and are not shared with other faculty.'}
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Question
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full md:w-72">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search questions by text or topic..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white"
          >
            <option value="">All Types</option>
            <option value="mcq">Single MCQ</option>
            <option value="multiple_select">Multiple Select</option>
            <option value="true_false">True / False</option>
            <option value="short_answer">Short Answer</option>
            <option value="coding">Coding Exercise</option>
          </select>

          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white"
          >
            <option value="">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
            Could not load the question bank: {loadError}
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            No questions matching your criteria.
          </div>
        ) : (
          questions.map((q, idx) => (
            <div
              key={q.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-slate-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center text-xs">
                      #{idx + 1}
                    </span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {q.question_type.replace('_', ' ')}
                    </span>
                    <span
                      className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                        q.difficulty === 'easy'
                          ? 'bg-emerald-50 text-emerald-700'
                          : q.difficulty === 'medium'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {q.difficulty}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs font-semibold text-slate-700">{q.default_marks} Marks</span>
                    {q.negative_marks > 0 && (
                      <span className="text-xs text-red-500 font-semibold">(-{q.negative_marks} neg)</span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-slate-900 leading-relaxed">{q.question_text}</p>

                  {/* Options Display */}
                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                      {q.options.map((opt) => (
                        <div
                          key={opt.id}
                          className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                            opt.is_correct
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold ${
                              opt.is_correct ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {opt.option_key}
                          </span>
                          <span className="flex-1">{opt.option_text}</span>
                          {opt.is_correct && <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
                        </div>
                      ))}
                    </div>
                  )}

                  {q.explanation && (
                    <div className="mt-3 text-xs text-slate-500 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                      <span className="font-semibold text-slate-700">Explanation:</span> {q.explanation}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setDeleteQuestionId(q.id)}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                  title="Delete Question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Question Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white text-slate-900 rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-bold text-slate-900">Create New Question</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuestion} className="p-6 space-y-4 text-slate-900">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <select
                    value={form.subject_id}
                    onChange={(e) => setForm({ ...form, subject_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Question Type</label>
                  <select
                    value={form.question_type}
                    onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white"
                  >
                    <option value="mcq">Single-Choice MCQ</option>
                    <option value="multiple_select">Multiple-Select</option>
                    <option value="true_false">True / False</option>
                    <option value="short_answer">Short Answer</option>
                    <option value="coding">Coding Exercise (Python / Java)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value as DifficultyLevel })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Question Prompt / Text *</label>
                <textarea
                  rows={3}
                  required
                  value={form.question_text}
                  onChange={(e) => setForm({ ...form, question_text: e.target.value })}
                  placeholder="Type question prompt clearly..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white"
                />
              </div>

              {form.question_type === 'coding' && (
                <div className="space-y-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2">Enabled Languages</label>
                    <div className="flex gap-5">
                      {(['python', 'java'] as const).map((language) => (
                        <label key={language} className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={form.coding_config.languages.includes(language)}
                            onChange={(e) => setForm({
                              ...form,
                              coding_config: {
                                ...form.coding_config,
                                languages: e.target.checked
                                  ? [...form.coding_config.languages, language]
                                  : form.coding_config.languages.filter((item) => item !== language),
                              },
                            })}
                          />
                          {language === 'python' ? 'Python' : 'Java'}
                        </label>
                      ))}
                    </div>
                  </div>
                  {form.coding_config.languages.map((language) => (
                    <div key={language}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {language === 'python' ? 'Python' : 'Java'} Instructor Reference Code
                      </label>
                      <p className="mb-2 text-[11px] text-slate-500">
                        Kept private for instructors. Students receive a blank editor and write their own solution.
                      </p>
                      <textarea
                        rows={5}
                        spellCheck={false}
                        value={form.coding_config.starter_code[language] || ''}
                        onChange={(e) => setForm({
                          ...form,
                          coding_config: {
                            ...form.coding_config,
                            starter_code: { ...form.coding_config.starter_code, [language]: e.target.value },
                          },
                        })}
                        className="w-full font-mono px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Test Cases (JSON)</label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Mark examples with <code>is_sample: true</code>. Other cases stay hidden and are used for automatic grading.
                    </p>
                    <textarea
                      rows={8}
                      spellCheck={false}
                      value={codingTestCasesText}
                      onChange={(e) => setCodingTestCasesText(e.target.value)}
                      className="w-full font-mono px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Marks Awarded *</label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    required
                    value={form.default_marks}
                    onChange={(e) => setForm({ ...form, default_marks: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Negative Marks</label>
                  <input
                    type="number"
                    step="0.25"
                    min={0}
                    value={form.negative_marks}
                    onChange={(e) => setForm({ ...form, negative_marks: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Options Section */}
              {form.question_type !== 'short_answer' && form.question_type !== 'coding' && (
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Answer Options (Click checkmark to toggle correct key)
                  </label>
                  {form.options.map((opt, i) => (
                    <div key={opt.option_key} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOptionCorrectToggle(i)}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                          opt.is_correct
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                        title="Toggle correct"
                      >
                        {opt.is_correct ? <Check className="w-4 h-4" /> : opt.option_key}
                      </button>
                      <input
                        type="text"
                        required
                        value={opt.option_text}
                        onChange={(e) => handleOptionTextChange(i, e.target.value)}
                        placeholder={`Option ${opt.option_key} text...`}
                        className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Explanation / Solution Note</label>
                <textarea
                  rows={2}
                  value={form.explanation}
                  onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                  placeholder="Visible to student post-exam..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Question Confirmation */}
      <ConfirmModal
        isOpen={deleteQuestionId !== null}
        title="Delete Question"
        message="Are you sure you want to delete this question? Any exams linked to it will update their total marks."
        confirmLabel="Delete Question"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteQuestionId(null)}
      />
    </div>
  );
};
