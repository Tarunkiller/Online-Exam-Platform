import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { AdminStats } from '../../types';
import { StatsCard } from '../../components/StatsCard';
import {
  Users,
  GraduationCap,
  BookOpen,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  TrendingUp,
  Activity,
  Award,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const data = await api.getAdminStats();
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
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-500/10 text-purple-400 border border-purple-500/30">
              <Sparkles className="w-3.5 h-3.5" /> Super Admin Control Deck
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-heading">
            Platform Governance & Monitoring
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Global monitoring of candidates, examiners, examinations, and security events.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/admin/users"
            className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs rounded-xl shadow-glow-indigo transition-all btn-shimmer"
          >
            Manage Users
          </Link>
          <Link
            to="/admin/exams"
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold text-xs rounded-xl shadow-sm transition-colors"
          >
            All Examinations
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatsCard
          title="Total Students"
          value={stats?.total_students || 0}
          subtitle="Enrolled candidates"
          icon={GraduationCap}
          color="emerald"
        />
        <StatsCard
          title="Total Instructors"
          value={stats?.total_instructors || 0}
          subtitle="Faculty & Examiners"
          icon={BookOpen}
          color="blue"
        />
        <StatsCard
          title="Total Examinations"
          value={stats?.total_examinations || 0}
          subtitle={`${stats?.active_examinations || 0} currently active`}
          icon={FileSpreadsheet}
          color="indigo"
        />
        <StatsCard
          title="Total Submissions"
          value={stats?.total_attempts || 0}
          subtitle={`Platform avg: ${stats?.platform_avg_score || 0}%`}
          icon={Award}
          color="purple"
        />
      </div>

      {/* Grid: Recent Submissions & Recent Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Submissions */}
        <div className="bg-slate-900/80 rounded-3xl border border-slate-800 p-6 shadow-xl backdrop-blur">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-bold text-white font-heading">Recent Examination Submissions</h3>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Live Feed
            </span>
          </div>

          <div className="divide-y divide-slate-800/60 mt-3">
            {stats?.recent_submissions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No submissions recorded yet</div>
            ) : (
              stats?.recent_submissions.map((sub) => (
                <div key={sub.id} className="py-3.5 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white">{sub.student_name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{sub.exam_title}</p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-black ${
                        sub.passed
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {sub.percentage}% ({sub.passed ? 'PASSED' : 'FAILED'})
                    </span>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {new Date(sub.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Audit Activities */}
        <div className="bg-slate-900/80 rounded-3xl border border-slate-800 p-6 shadow-xl backdrop-blur">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-purple-400" />
              <h3 className="text-base font-bold text-white font-heading">System Security Audit Log</h3>
            </div>
            <Link to="/admin/audit" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300">
              View All &rarr;
            </Link>
          </div>

          <div className="divide-y divide-slate-800/60 mt-3">
            {stats?.recent_activities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No audit logs recorded</div>
            ) : (
              stats?.recent_activities.map((act) => (
                <div key={act.id} className="py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                    <div>
                      <p className="text-xs font-mono font-bold text-slate-200">{act.action}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {act.entity} by <span className="font-semibold text-white">{act.user}</span>
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
