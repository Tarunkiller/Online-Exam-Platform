import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Examination } from '../../types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  BookCheck,
  PlusCircle,
  Eye,
  Edit,
  Trash2,
  CheckCircle2,
  BarChart3,
  Clock,
  Award,
} from 'lucide-react';

export const ExamsList: React.FC = () => {
  const { user, role } = useAuth();
  const [exams, setExams] = useState<Examination[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteExamId, setDeleteExamId] = useState<number | null>(null);

  const fetchExams = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await api.getExams();
      setExams(data);
    } catch (e) {
      console.error(e);
      setLoadError(e instanceof Error ? e.message : 'Unable to load examinations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const handleTogglePublish = async (id: number) => {
    try {
      const res = await api.togglePublishExam(id);
      setExams((prev) =>
        prev.map((e) => (e.id === id ? { ...e, status: res.status } : e))
      );
    } catch (e: any) {
      alert(e.message || 'Failed to toggle status');
    }
  };

  const handleDelete = async () => {
    if (!deleteExamId) return;
    try {
      await api.deleteExam(deleteExamId);
      setExams((prev) => prev.filter((e) => e.id !== deleteExamId));
      setDeleteExamId(null);
    } catch (e: any) {
      alert(e.message || 'Failed to delete exam');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Examinations Management</h1>
          <p className="text-sm text-slate-500 mt-1">View examinations created by you and assigned to your course tracks.</p>
        </div>
        <Link
          to="/instructor/exams/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors"
        >
          <PlusCircle className="w-4 h-4" /> Create New Examination
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
              <tr>
                <th className="px-6 py-4">Title & Subject</th>
                <th className="px-6 py-4">Timing & Duration</th>
                <th className="px-6 py-4">Marks & Negative</th>
                <th className="px-6 py-4">Questions</th>
                <th className="px-6 py-4">Submissions</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={7} role="alert" className="text-center py-12 text-rose-600">
                    Could not load examinations: {loadError}
                  </td>
                </tr>
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    No examinations have been created or assigned to your course tracks yet.
                  </td>
                </tr>
              ) : (
                exams.map((exam) => {
                  const canManage = role === 'super_admin' || exam.created_by === user?.id;
                  return (
                  <tr key={exam.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{exam.title}</div>
                      <div className="text-xs text-indigo-600 font-medium mt-0.5">
                        {exam.subject_name} ({exam.subject_code})
                      </div>
                      {exam.created_by !== user?.id && (
                        <div className="mt-1 text-[10px] font-medium text-slate-400">
                          Assigned{exam.course_track_name ? ` · ${exam.course_track_name}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div className="font-semibold text-slate-800">{exam.duration_minutes} minutes</div>
                      <div className="text-slate-400">Max Attempts: {exam.max_attempts}</div>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div>Total: <span className="font-semibold text-slate-800">{exam.total_marks}</span></div>
                      <div className="text-slate-400">Pass: {exam.passing_marks} | Neg: -{exam.negative_marking}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                        {exam.question_count} Questions
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        to={`/instructor/results?exam_id=${exam.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        <Award className="w-3.5 h-3.5" />
                        {exam.attempt_count} Submissions
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      {canManage ? (
                        <button
                          onClick={() => handleTogglePublish(exam.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                            exam.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                          }`}
                          title="Click to toggle publish"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {exam.status.toUpperCase()}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                        <CheckCircle2 className="w-3 h-3" />
                        {exam.status.toUpperCase()}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/instructor/exams/${exam.id}/analytics`}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Performance Analytics"
                        >
                          <BarChart3 className="w-4 h-4" />
                        </Link>
                        {canManage && (
                          <>
                            <Link
                              to={`/instructor/exams/${exam.id}/edit`}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Edit Exam"
                            >
                              <Edit className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => setDeleteExamId(exam.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Exam"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteExamId !== null}
        title="Delete Examination"
        message="Are you sure you want to permanently delete this examination?"
        confirmLabel="Delete Exam"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteExamId(null)}
      />
    </div>
  );
};
