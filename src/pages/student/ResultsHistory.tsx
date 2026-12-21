import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { ResultSummaryItem } from '../../types';
import { Link } from 'react-router-dom';
import { History, Award, CheckCircle, XCircle, ArrowRight, Clock } from 'lucide-react';

export const ResultsHistory: React.FC = () => {
  const [results, setResults] = useState<ResultSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        const data = await api.getMyResults();
        setResults(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Examination History & Results</h1>
        <p className="text-sm text-slate-500 mt-1">Review all your completed examinations, scores, and detailed answer breakdowns.</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
              <tr>
                <th className="px-6 py-4">Submission ID</th>
                <th className="px-6 py-4">Marks Obtained</th>
                <th className="px-6 py-4">Percentage</th>
                <th className="px-6 py-4">Result Status</th>
                <th className="px-6 py-4">Time Taken</th>
                <th className="px-6 py-4">Submitted At</th>
                <th className="px-6 py-4 text-right">Detailed Scorecard</th>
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
                    No examination results found.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4 text-xs font-mono font-bold text-indigo-600">
                      #{r.id}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-800">
                      {r.obtained_marks} / {r.total_marks}
                    </td>
                    <td className="px-6 py-4 text-xs font-bold text-slate-900">
                      {r.percentage}%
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
                        Review Answers <ArrowRight className="w-3.5 h-3.5" />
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

