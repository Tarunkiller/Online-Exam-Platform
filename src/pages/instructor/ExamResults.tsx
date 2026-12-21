import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { ResultSummaryItem, Examination } from '../../types';
import {
  Award,
  Download,
  Search,
  CheckCircle,
  XCircle,
  Eye,
  Clock,
  Filter,
} from 'lucide-react';

export const ExamResults: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialExamId = searchParams.get('exam_id');

  const [results, setResults] = useState<ResultSummaryItem[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>(initialExamId || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [passFilter, setPassFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const fetchResults = async () => {
    try {
      setLoading(true);
      const [resData, examsData] = await Promise.all([
        api.getResults({
          exam_id: selectedExamId ? Number(selectedExamId) : undefined,
          is_passed: passFilter !== '' ? passFilter === 'true' : undefined,
          search: searchTerm || undefined,
        }),
        api.getExams(),
      ]);
      setResults(resData);
      setExams(examsData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [selectedExamId, passFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchResults();
  };

  const handleExportCsv = () => {
    if (!selectedExamId) {
      alert('Please select a specific examination from the dropdown filter to export its CSV report.');
      return;
    }
    const token = localStorage.getItem('token');
    window.open(`/api/results/export/csv?exam_id=${selectedExamId}&token=${token}`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Examination Submissions & Results</h1>
          <p className="text-sm text-slate-500 mt-1">Review candidate scorecards, grading records, and export reports.</p>
        </div>
        {selectedExamId && (
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors"
          >
            <Download className="w-4 h-4" /> Download CSV Report
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full md:w-72">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search candidate name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white"
          >
            <option value="">All Examinations</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
              </option>
            ))}
          </select>

          <select
            value={passFilter}
            onChange={(e) => setPassFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white"
          >
            <option value="">All Outcomes</option>
            <option value="true">Passed Candidates</option>
            <option value="false">Failed Candidates</option>
          </select>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
              <tr>
                <th className="px-6 py-4">Candidate</th>
                <th className="px-6 py-4">Score & Total</th>
                <th className="px-6 py-4">Percentage</th>
                <th className="px-6 py-4">Outcome</th>
                <th className="px-6 py-4">Duration</th>
                <th className="px-6 py-4">Submitted At</th>
                <th className="px-6 py-4 text-right">Scorecard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  </td>
                </tr>
              ) : results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    No submissions recorded for this criteria.
                  </td>
                </tr>
              ) : (
                results.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-xs">
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">{r.student_name}</div>
                          <div className="text-xs text-slate-400">
                            {r.student_email} {r.student_id_number && `• ${r.student_id_number}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-800">
                      {r.obtained_marks} / {r.total_marks}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-900 text-xs">{r.percentage}%</span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          r.is_passed
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : 'bg-red-50 text-red-700 border border-red-100'
                        }`}
                      >
                        {r.is_passed ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {r.is_passed ? 'PASSED' : 'FAILED'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {Math.floor(r.time_taken_seconds / 60)}m {r.time_taken_seconds % 60}s
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-400">
                      {r.submit_time ? new Date(r.submit_time).toLocaleString() : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/student/results/${r.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs rounded-xl transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" /> View Review
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

