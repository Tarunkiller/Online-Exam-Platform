import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Examination } from '../../types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { Eye, Trash2, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export const ExamsAdmin: React.FC = () => {
  const [exams, setExams] = useState<Examination[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteExamId, setDeleteExamId] = useState<number | null>(null);

  const fetchExams = async () => {
    try {
      setLoading(true);
      const data = await api.getExams();
      setExams(data);
    } catch (e) {
      console.error(e);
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
      alert(e.message || 'Failed to toggle exam status');
    }
  };

  const handleDeleteExam = async () => {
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
    <div className="space-y-6 text-slate-100">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-heading">
          System-Wide Examinations
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Audit, monitor, and govern all examinations across all faculty and departments.
        </p>
      </div>

      <div className="bg-slate-900/70 rounded-3xl border border-slate-800 shadow-xl overflow-hidden backdrop-blur">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-[11px] uppercase font-bold tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-4">Examination</th>
                <th className="px-6 py-4">Subject</th>
                <th className="px-6 py-4">Created By</th>
                <th className="px-6 py-4">Duration & Marks</th>
                <th className="px-6 py-4">Submissions</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  </td>
                </tr>
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-500">
                    No examinations created yet
                  </td>
                </tr>
              ) : (
                exams.map((exam) => (
                  <tr key={exam.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-white">{exam.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{exam.question_count} Questions</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-indigo-300">
                      {exam.subject_name} ({exam.subject_code})
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-300">
                      {exam.creator_name}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div><span className="font-semibold text-white">{exam.duration_minutes} mins</span></div>
                      <div className="text-slate-400">Total: {exam.total_marks} | Pass: {exam.passing_marks}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-800 text-slate-200 border border-slate-700">
                        {exam.attempt_count} attempts
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleTogglePublish(exam.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                          exam.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25'
                        }`}
                        title="Click to toggle publish"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {exam.status.toUpperCase()}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/instructor/exams/${exam.id}/analytics`}
                          className="p-2 text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-xl transition-colors"
                          title="View Exam Analytics"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => setDeleteExamId(exam.id)}
                          className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
                          title="Delete Exam"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteExamId !== null}
        title="Delete Examination"
        message="Are you sure you want to delete this examination? All student attempts, responses, and scorecards will be permanently removed."
        confirmLabel="Delete Exam"
        variant="danger"
        onConfirm={handleDeleteExam}
        onCancel={() => setDeleteExamId(null)}
      />
    </div>
  );
};
