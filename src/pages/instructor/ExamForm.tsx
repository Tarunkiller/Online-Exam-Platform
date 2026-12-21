import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Subject, Question, QuestionType, CourseTrack } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, Save, PlusCircle, CheckSquare, Square, Info } from 'lucide-react';

export const ExamForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { user } = useAuth();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courseTracks, setCourseTracks] = useState<CourseTrack[]>([]);
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [questionTypeFilter, setQuestionTypeFilter] = useState<QuestionType | ''>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    subject_id: 1,
    course_track_id: '',
    description: '',
    instructions: '1. Ensure stable internet connection.\n2. Do not refresh the page during the exam.\n3. Timer will automatically submit on expiration.',
    duration_minutes: 30,
    total_marks: 20,
    passing_marks: 10,
    negative_marking: 0.0,
    max_attempts: 1,
    start_time: '',
    end_time: '',
    status: 'published',
    shuffle_questions: true,
    shuffle_options: true,
    show_result_immediately: true,
  });

  useEffect(() => {
    const initData = async () => {
      try {
        setLoading(true);
        const [subjs, qs, tracks] = await Promise.all([
          api.getSubjects(),
          api.getQuestions(),
          api.getCourseTracks(),
        ]);
        setSubjects(subjs);
        setAvailableQuestions(
          user?.role.name === 'super_admin'
            ? qs
            : qs.filter((question) => question.created_by === user?.id)
        );
        setCourseTracks(tracks);

        if (subjs.length > 0 && !formData.subject_id) {
          setFormData((prev) => ({ ...prev, subject_id: subjs[0].id }));
        }

        if (isEdit) {
          const exam = await api.getExamById(Number(id));
          setFormData({
            title: exam.title,
            subject_id: exam.subject_id,
            course_track_id: exam.course_track_id ? String(exam.course_track_id) : '',
            description: exam.description || '',
            instructions: exam.instructions || '',
            duration_minutes: exam.duration_minutes,
            total_marks: exam.total_marks,
            passing_marks: exam.passing_marks,
            negative_marking: exam.negative_marking,
            max_attempts: exam.max_attempts,
            start_time: exam.start_time ? exam.start_time.substring(0, 16) : '',
            end_time: exam.end_time ? exam.end_time.substring(0, 16) : '',
            status: exam.status,
            shuffle_questions: exam.shuffle_questions,
            shuffle_options: exam.shuffle_options,
            show_result_immediately: exam.show_result_immediately,
          });
          if (exam.questions) {
            setSelectedQuestionIds(exam.questions.map((q: any) => q.id));
          }
        }
      } catch (e: any) {
        setError(e.message || 'Failed to initialize form');
      } finally {
        setLoading(false);
      }
    };
    initData();
  }, [id, isEdit, user?.id, user?.role.name]);

  const toggleQuestionSelection = (qid: number) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qid) ? prev.filter((item) => item !== qid) : [...prev, qid]
    );
  };

  const calculateSelectedMarks = () => {
    return availableQuestions
      .filter((q) => selectedQuestionIds.includes(q.id))
      .reduce((sum, q) => sum + q.default_marks, 0);
  };

  const visibleQuestions = questionTypeFilter
    ? availableQuestions.filter((question) => question.question_type === questionTypeFilter)
    : availableQuestions;
  const availableCourseTracks = user?.role.name === 'super_admin'
    ? courseTracks
    : user?.assigned_course_tracks || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isEdit && !formData.course_track_id) {
      setError('Select the course track this test is for.');
      return;
    }
    setLoading(true);

    try {
      const payload: any = {
        ...formData,
        subject_id: Number(formData.subject_id),
        course_track_id: formData.course_track_id ? Number(formData.course_track_id) : null,
        duration_minutes: Number(formData.duration_minutes),
        total_marks: calculateSelectedMarks() || Number(formData.total_marks),
        passing_marks: Number(formData.passing_marks),
        negative_marking: Number(formData.negative_marking),
        max_attempts: Number(formData.max_attempts),
        start_time: formData.start_time ? new Date(formData.start_time).toISOString() : null,
        end_time: formData.end_time ? new Date(formData.end_time).toISOString() : null,
        question_ids: selectedQuestionIds,
      };

      if (isEdit) {
        await api.updateExam(Number(id), payload);
        // Also update questions link
        await api.assignQuestionsToExam(Number(id), {
          questions: selectedQuestionIds.map((qid, idx) => ({
            question_id: qid,
            marks: availableQuestions.find((q) => q.id === qid)?.default_marks || 1,
            order_index: idx,
          })),
        });
      } else {
        await api.createExam(payload);
      }
      navigate('/instructor/exams');
    } catch (err: any) {
      setError(err.message || 'Failed to save examination');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to="/instructor/exams"
          className="p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-600 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {isEdit ? 'Edit Examination' : 'Create New Examination'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure examination rules, scoring policies, and link questions.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 text-slate-900">
        {/* Section 1: Basic Info */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-100">
            1. Examination Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Examination Title *</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Data Structures & Algorithms Midterm"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Test to Course *</label>
              <select
                required={!isEdit}
                value={formData.course_track_id}
                onChange={(e) => setFormData({ ...formData, course_track_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">{isEdit ? 'General / legacy test' : 'Select course track'}</option>
                {availableCourseTracks.map((track) => (
                  <option key={track.id} value={track.id}>{track.name}</option>
                ))}
              </select>
              {availableCourseTracks.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-700">An administrator must assign you to a course before you can create course tests.</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject / Discipline *</label>
              <select
                value={formData.subject_id}
                onChange={(e) => setFormData({ ...formData, subject_id: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief summary of exam scope and target topics..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student Instructions & Rules</label>
            <textarea
              rows={3}
              value={formData.instructions}
              onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Section 2: Timing & Scoring */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-100">
            2. Timing, Attempts & Grading Parameters
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Mins) *</label>
              <input
                type="number"
                min={1}
                max={600}
                required
                value={formData.duration_minutes}
                onChange={(e) => setFormData({ ...formData, duration_minutes: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Passing Marks *</label>
              <input
                type="number"
                min={0}
                required
                value={formData.passing_marks}
                onChange={(e) => setFormData({ ...formData, passing_marks: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Negative Mark Deduction</label>
              <input
                type="number"
                step="0.25"
                min={0}
                value={formData.negative_marking}
                onChange={(e) => setFormData({ ...formData, negative_marking: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Attempts *</label>
              <input
                type="number"
                min={1}
                max={10}
                value={formData.max_attempts}
                onChange={(e) => setFormData({ ...formData, max_attempts: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Schedule (Optional)</label>
              <input
                type="datetime-local"
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Deadline (Optional)</label>
              <input
                type="datetime-local"
                value={formData.end_time}
                onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>

          {/* Options Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.shuffle_questions}
                onChange={(e) => setFormData({ ...formData, shuffle_questions: e.target.checked })}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              Shuffle Questions Order
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.shuffle_options}
                onChange={(e) => setFormData({ ...formData, shuffle_options: e.target.checked })}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              Shuffle Answer Options
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.show_result_immediately}
                onChange={(e) => setFormData({ ...formData, show_result_immediately: e.target.checked })}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              Show Results Immediately
            </label>
          </div>
        </div>

        {/* Section 3: Question Selection */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                3. Link Questions from {user?.role.name === 'super_admin'
                  ? 'All Question Banks'
                  : `${user?.full_name || 'Your'}'s Question Bank`}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Selected: <span className="font-bold text-indigo-600">{selectedQuestionIds.length} questions</span> | Total Marks: <span className="font-bold text-indigo-600">{calculateSelectedMarks()} marks</span>
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {user?.role.name === 'super_admin'
                  ? 'Showing questions from all instructor banks.'
                  : `Only questions created by ${user?.full_name || 'you'} appear here.`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={questionTypeFilter}
                onChange={(e) => setQuestionTypeFilter(e.target.value as QuestionType | '')}
                aria-label="Filter exam questions by type"
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white"
              >
                <option value="">All Question Types</option>
                <option value="mcq">Single MCQ</option>
                <option value="multiple_select">Multiple Select</option>
                <option value="true_false">True / False</option>
                <option value="short_answer">Short Answer</option>
                <option value="coding">Coding Compiler (Python / Java)</option>
              </select>
              <Link
                to="/instructor/questions"
                target="_blank"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Manage Bank
              </Link>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl p-2 bg-slate-50/50">
            {visibleQuestions.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {questionTypeFilter === 'coding' && availableQuestions.length > 0
                  ? 'No coding questions yet. Create a Coding Exercise with Python and/or Java in the Question Bank, then return here.'
                  : availableQuestions.length === 0
                  ? user?.role.name === 'super_admin'
                    ? 'No questions found across the question banks.'
                    : 'No questions found in your question bank. Create questions first in the Question Bank.'
                  : 'No questions match this type.'}
              </div>
            ) : (
              visibleQuestions.map((q) => {
                const isSelected = selectedQuestionIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    onClick={() => toggleQuestionSelection(q.id)}
                    className={`p-3 rounded-lg flex items-start gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-indigo-50/80 border border-indigo-200' : 'hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="mt-0.5 text-indigo-600">
                      {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-medium text-slate-800 leading-snug">{q.question_text}</p>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                        <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/60 font-bold">
                          {q.question_type}
                        </span>
                        <span>•</span>
                        <span>{q.default_marks} Marks</span>
                        <span>•</span>
                        <span className="capitalize">{q.difficulty}</span>
                        {q.question_type === 'coding' && q.coding_config?.languages?.length ? (
                          <>
                            <span>•</span>
                            <span className="font-semibold text-indigo-700">
                              Compiler: {q.coding_config.languages.map((language) => language === 'python' ? 'Python' : 'Java').join(' / ')}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3">
          <Link
            to="/instructor/exams"
            className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-indigo-200 transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {loading ? 'Saving...' : isEdit ? 'Update Examination' : 'Save & Publish Examination'}
          </button>
        </div>
      </form>
    </div>
  );
};
