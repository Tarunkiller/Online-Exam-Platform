import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ExamStudentCard, StudentStats } from '../../types';
import { StatsCard } from '../../components/StatsCard';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  BookCheck,
  Award,
  TrendingUp,
  Clock,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  History,
  Layers,
  ChevronRight,
} from 'lucide-react';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [exams, setExams] = useState<ExamStudentCard[]>([]);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [examsData, statsData] = await Promise.all([
          api.getExams(),
          api.getStudentStats(),
        ]);
        setExams(examsData);
        setStats(statsData);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Student Profile Hero Banner */}
      <div className="bg-gradient-to-r from-orange-50 via-white to-amber-50 border border-orange-200 rounded-3xl p-6 sm:p-8 text-slate-800 shadow-xl relative overflow-hidden">
        {/* Glow corner */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                <Sparkles className="w-3.5 h-3.5" /> Candidate Portal
              </span>
              {user?.student_profile?.student_id_number && (
                <span className="break-all text-xs font-mono font-semibold text-slate-400">
                  ID: {user.student_profile.student_id_number}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight font-heading">
              Welcome, {user?.full_name}! 👋
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-2 max-w-xl leading-relaxed">
              Enrolled in the <span className="text-white font-semibold">{user?.course_track?.name || 'course track'}</span> track. 
              Review your scheduled assessments and inspect graded scorecards below.
            </p>
            <div className="mt-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300">
                Your course faculty
              </p>
              {user?.course_faculty?.length ? (
                <div className="mt-2 grid max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                  {user.course_faculty.map((faculty) => (
                    <div
                      key={faculty.id}
                      className="rounded-xl border border-orange-100 bg-white/80 px-3 py-2.5"
                    >
                      <p className="text-sm font-semibold text-white">{faculty.full_name}</p>
                      <a
                        href={`mailto:${faculty.email}`}
                        className="mt-1 block break-all text-xs text-indigo-300 hover:text-indigo-200"
                      >
                        {faculty.email}
                      </a>
                      {faculty.phone_number && (
                        <a
                          href={`tel:${faculty.phone_number}`}
                          className="mt-1 block text-xs text-slate-300 hover:text-white"
                        >
                          {faculty.phone_number}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-slate-400">
                  Faculty will appear here once an instructor is assigned to your course.
                </p>
              )}
            </div>
          </div>

          <div className="w-fit max-w-full flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 bg-white/80 backdrop-blur rounded-2xl p-4 sm:p-5 border border-orange-100">
            <div>
              <p className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">Department</p>
              <p className="text-sm font-bold text-white mt-0.5">
                {user?.student_profile?.department || 'Computer Science'}
              </p>
            </div>
            <div className="w-[1px] h-9 bg-orange-100" />
            <div>
              <p className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">Class Batch</p>
              <p className="text-sm font-bold text-white mt-0.5">
                {user?.student_profile?.batch_year || '2026'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatsCard
          title="Available Exams"
          value={stats?.available_exams_count || 0}
          subtitle="Open for attempt"
          icon={BookCheck}
          color="indigo"
        />
        <StatsCard
          title="Completed Exams"
          value={stats?.completed_exams_count || 0}
          subtitle="Past attempts"
          icon={Award}
          color="blue"
        />
        <StatsCard
          title="Average Score"
          value={`${stats?.average_score_percentage || 0}%`}
          subtitle="Cumulative score"
          icon={TrendingUp}
          color="purple"
        />
        <StatsCard
          title="Passed Exams"
          value={stats?.passed_exams_count || 0}
          subtitle="Qualified certifications"
          icon={CheckCircle2}
          color="emerald"
        />
      </div>

      {/* Available Examinations Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white font-heading">Available Examinations</h2>
            <p className="text-xs text-slate-400 mt-0.5">Active assessments open for candidate submission</p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-800/80 text-slate-400 border border-slate-700/60">
            {exams.length} Exams Ready
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {exams.length === 0 ? (
            <div className="col-span-full bg-slate-900/60 rounded-3xl border border-slate-800 p-12 text-center text-slate-500">
              No examinations currently active for your discipline. Check back soon!
            </div>
          ) : (
            exams.map((exam) => (
              <div
                key={exam.id}
                className="bg-slate-900/70 border border-slate-800/80 rounded-3xl p-6 shadow-xl hover:border-slate-700 backdrop-blur transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                {/* Subtle gradient border highlight on hover */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 opacity-80" />

                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {exam.subject_name}
                    </span>
                    <div className="flex items-center gap-1 text-xs text-slate-400 font-medium">
                      <Clock className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{exam.duration_minutes} mins</span>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-white leading-snug line-clamp-2 font-heading group-hover:text-indigo-300 transition-colors">
                    {exam.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                    {exam.description || 'Comprehensive evaluation covering course competencies.'}
                  </p>

                  <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-800 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[11px] font-medium">Total Marks</span>
                      <span className="font-bold text-white text-sm">{exam.total_marks}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] font-medium">Passing Marks</span>
                      <span className="font-bold text-white text-sm">{exam.passing_marks}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] font-medium">Attempts Used</span>
                      <span className="font-semibold text-slate-300">
                        {exam.user_attempt_count} / {exam.max_attempts}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] font-medium">Negative Marking</span>
                      <span className="font-semibold text-slate-300">
                        {exam.negative_marking > 0 ? `-${exam.negative_marking} / wrong` : 'None'}
                      </span>
                    </div>
                  </div>

                  {exam.user_best_score !== null && exam.user_best_score !== undefined && (
                    <div className="mt-3.5 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Your Best Score:</span>
                      <span className="font-bold text-emerald-400">{exam.user_best_score}%</span>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800">
                  {exam.can_start ? (
                    <Link
                      to={`/student/exams/${exam.id}/intro`}
                      className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-glow-indigo transition-all btn-shimmer"
                    >
                      Start Examination <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <button
                      disabled
                      className="w-full py-2.5 bg-slate-800/50 text-slate-500 font-semibold text-xs rounded-xl cursor-not-allowed text-center border border-slate-800"
                    >
                      {exam.status_reason || 'Ineligible for Attempt'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent History Table */}
      <div className="bg-slate-900/70 border border-slate-800/80 rounded-3xl shadow-xl overflow-hidden backdrop-blur">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-heading">
              Recent Completed Scorecards
            </h3>
          </div>
          <Link to="/student/results" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors">
            View All History &rarr;
          </Link>
        </div>

        <div className="divide-y divide-slate-800/60">
          {!stats?.recent_results || stats.recent_results.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No examination attempts completed yet. Start an exam above!
            </div>
          ) : (
            stats.recent_results.map((res) => (
              <div key={res.id} className="p-4 sm:px-6 flex items-center justify-between hover:bg-slate-800/30 transition-colors">
                <div>
                  <h4 className="text-sm font-bold text-white">{res.exam_title}</h4>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <span>{res.subject}</span>
                    <span>•</span>
                    <span>Submitted on {res.date}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                        res.is_passed
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-glow-emerald'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {res.percentage}% ({res.is_passed ? 'PASSED' : 'FAILED'})
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                      {res.score} / {res.total} marks
                    </p>
                  </div>

                  <Link
                    to={`/student/results/${res.id}`}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
                    title="View Full Scorecard"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
