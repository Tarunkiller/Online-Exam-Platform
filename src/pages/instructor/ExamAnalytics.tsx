import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { ArrowLeft, Award, Users, CheckCircle, Clock, TrendingUp } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

export const ExamAnalytics: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const res = await api.getExamAnalytics(Number(id));
        setData(res);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchAnalytics();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-12 text-slate-500">
        Examination analytics not available.
      </div>
    );
  }

  const pieData = [
    { name: 'Passed', value: data.passed_count, color: '#10b981' },
    { name: 'Failed', value: data.failed_count, color: '#ef4444' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to="/instructor/exams"
          className="p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-600 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Performance Analytics</h1>
          <p className="text-sm text-slate-500 mt-0.5">{data.exam_title}</p>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Submissions</p>
          <h3 className="text-xl font-bold text-slate-900 mt-1">{data.total_submissions}</h3>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Pass Rate</p>
          <h3 className="text-xl font-bold text-emerald-600 mt-1">{data.pass_rate}%</h3>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Average Score</p>
          <h3 className="text-xl font-bold text-indigo-600 mt-1">{data.avg_score}</h3>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Highest Score</p>
          <h3 className="text-xl font-bold text-purple-600 mt-1">{data.highest_score}</h3>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Lowest Score</p>
          <h3 className="text-xl font-bold text-slate-600 mt-1">{data.lowest_score}</h3>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Avg Duration</p>
          <h3 className="text-xl font-bold text-slate-800 mt-1">
            {Math.floor(data.avg_time_seconds / 60)}m {data.avg_time_seconds % 60}s
          </h3>
        </div>
      </div>

      {/* Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Score Distribution */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100">
            Score Distribution (Candidate Percentiles)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.score_distribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(val: any) => [`${val} Candidates`, 'Count']}
                />
                <Bar dataKey="count" fill="#c2410c" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pass vs Fail Ratio */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-2 pb-2 border-b border-slate-100">
            Qualification Ratio
          </h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
            Total {data.total_submissions} Attempts Evaluated
          </div>
        </div>
      </div>

      {/* Question Accuracy Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            Per-Question Difficulty & Accuracy Index
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Question Prompt</th>
                <th className="px-6 py-3.5">Type & Difficulty</th>
                <th className="px-6 py-3.5">Marks</th>
                <th className="px-6 py-3.5">Responses</th>
                <th className="px-6 py-3.5">Correct / Wrong</th>
                <th className="px-6 py-3.5 text-right">Accuracy Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.questions_analysis.map((q: any) => (
                <tr key={q.question_id} className="hover:bg-slate-50/60">
                  <td className="px-6 py-4 font-medium text-slate-900 max-w-xs">{q.question_text}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                      {q.question_type}
                    </span>
                    <span className="text-slate-400 block mt-0.5 capitalize">{q.difficulty}</span>
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold text-slate-800">{q.marks}</td>
                  <td className="px-6 py-4 text-xs">{q.total_responses}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className="text-emerald-600 font-semibold">{q.correct_count}</span> /{' '}
                    <span className="text-red-500 font-semibold">{q.incorrect_count}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span
                      className={`font-bold text-xs ${
                        q.accuracy_rate >= 70
                          ? 'text-emerald-600'
                          : q.accuracy_rate >= 40
                          ? 'text-amber-600'
                          : 'text-red-600'
                      }`}
                    >
                      {q.accuracy_rate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

