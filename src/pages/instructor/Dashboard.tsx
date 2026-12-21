import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { InstructorStats } from '../../types';
import { StatsCard } from '../../components/StatsCard';
import { Link } from 'react-router-dom';
import {
  BookCheck,
  Award,
  TrendingUp,
  HelpCircle,
  PlusCircle,
  CheckCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export const InstructorDashboard: React.FC = () => {
  const [stats, setStats] = useState<InstructorStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await api.getInstructorStats();
        setStats(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8 text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Faculty Examination Deck
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-heading">
            Instructor Examination Portal
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Design exams, manage questions, and review student performance.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/instructor/exams/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-glow-indigo transition-all btn-shimmer"
          >
            <PlusCircle className="w-4 h-4" /> Create Exam
          </Link>
          <Link
            to="/instructor/questions"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-indigo-400" /> Question Bank
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatsCard
          title="Total Exams Created"
          value={stats?.total_created_exams || 0}
          subtitle={`${stats?.active_exams || 0} published & active`}
          icon={BookCheck}
          color="indigo"
        />
        <StatsCard
          title="Student Submissions"
          value={stats?.total_student_submissions || 0}
          subtitle="Completed attempts"
          icon={Award}
          color="blue"
        />
        <StatsCard
          title="Average Score"
          value={`${stats?.average_exam_score || 0}%`}
          subtitle="Across all submissions"
          icon={TrendingUp}
          color="purple"
        />
        <StatsCard
          title="Pass Rate"
          value={`${stats?.pass_rate_percentage || 0}%`}
          subtitle="Candidate qualification rate"
          icon={CheckCircle}
          color="emerald"
        />
      </div>

      {/* Charts & Exams Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Exam Submissions Chart */}
        <div className="lg:col-span-2 bg-slate-900/70 rounded-3xl border border-slate-800 p-6 shadow-xl backdrop-blur">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-base font-bold text-white font-heading">Exam Participation & Performance</h3>
              <p className="text-xs text-slate-400 mt-0.5">Average scores across created examinations</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Live Analytics
            </span>
          </div>

          <div className="h-64 mt-4">
            {stats?.exams_overview.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No exam submission data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.exams_overview || []} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#818cf8" stopOpacity={1} />
                      <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.8} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                  <XAxis
                    dataKey="title"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(val) => (val.length > 15 ? `${val.substring(0, 15)}...` : val)}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    axisLine={{ stroke: '#334155' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderRadius: '14px',
                      border: '1px solid #334155',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(val: any) => [`${val}%`, 'Avg Score']}
                  />
                  <Bar dataKey="avg_score" fill="url(#barGradient)" radius={[8, 8, 0, 0]} barSize={34} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Quick List */}
        <div className="bg-slate-900/70 rounded-3xl border border-slate-800 p-6 shadow-xl backdrop-blur flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white font-heading">My Examinations</h3>
              <Link to="/instructor/exams" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300">
                View All &rarr;
              </Link>
            </div>

            <div className="divide-y divide-slate-800/60 mt-2">
              {stats?.exams_overview.slice(0, 4).map((ex) => (
                <div key={ex.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-white line-clamp-1">{ex.title}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 uppercase">
                      {ex.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mt-1">
                    <span>{ex.submissions} Submissions</span>
                    <span className="font-bold text-indigo-400">{ex.avg_score}% Avg</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/instructor/results"
            className="w-full py-2.5 bg-slate-800/80 hover:bg-slate-800 text-slate-200 font-bold text-xs rounded-xl text-center border border-slate-700 flex items-center justify-center gap-1.5 transition-colors mt-4"
          >
            Review Student Submissions <ArrowRight className="w-3.5 h-3.5 text-indigo-400" />
          </Link>
        </div>
      </div>
    </div>
  );
};
