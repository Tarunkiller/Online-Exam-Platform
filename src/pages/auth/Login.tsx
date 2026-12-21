import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Zap,
  Timer,
  CheckCircle2,
  Users,
  Eye,
  EyeOff,
} from 'lucide-react';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await login({
        username_or_email: usernameOrEmail,
        password,
      });

      if (res.role === 'super_admin') {
        navigate('/admin/dashboard');
      } else if (res.role === 'instructor') {
        navigate('/instructor/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to authenticate. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const fillCredentials = (user: string, pass: string) => {
    setUsernameOrEmail(user);
    setPassword(pass);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-white text-slate-800 flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Ambient background glow orbs */}
      <div className="absolute top-[-15%] left-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-600/20 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-10%] w-[500px] h-[500px] rounded-full bg-purple-600/20 blur-[130px] pointer-events-none" />
      <div className="absolute top-[40%] right-[30%] w-[350px] h-[350px] rounded-full bg-cyan-500/10 blur-[120px] pointer-events-none" />

      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center z-10">
        {/* Left Side: Brand & Feature Showcase (Hidden on small screens) */}
        <div className="lg:col-span-6 hidden lg:flex flex-col justify-between space-y-8 pr-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-6 shadow-glow-indigo">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Next-Gen Online Examination Engine 2.0</span>
            </div>

            <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
              Empower Learning With <span className="gradient-text">Precision & Integrity</span>
            </h1>

            <p className="text-slate-400 text-base mt-4 leading-relaxed font-normal">
              A comprehensive examination ecosystem featuring server-synchronized timers, role-based workflows, automated evaluation, and deep analytics.
            </p>
          </div>

          {/* Feature Highlights Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 backdrop-blur">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-3">
                <Timer className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white">Server Timers</h4>
              <p className="text-xs text-slate-400 mt-1">Anti-tamper countdowns immune to browser clock tricks.</p>
            </div>

            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 backdrop-blur">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-3">
                <Zap className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white">Instant Grading</h4>
              <p className="text-xs text-slate-400 mt-1">Automated scoring with negative marking support.</p>
            </div>

            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 backdrop-blur">
              <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mb-3">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white">RBAC Security</h4>
              <p className="text-xs text-slate-400 mt-1">Strict tenant isolation between students & examiners.</p>
            </div>

            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 backdrop-blur">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-3">
                <Users className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white">Multi-Discipline</h4>
              <p className="text-xs text-slate-400 mt-1">Subject banks, multi-select, MCQs & short answers.</p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2 text-xs text-slate-400">
            <div className="flex -space-x-2">
              <div className="w-7 h-7 rounded-full bg-indigo-600 border-2 border-slate-900 flex items-center justify-center font-bold text-[10px] text-white">
                ET
              </div>
              <div className="w-7 h-7 rounded-full bg-purple-600 border-2 border-slate-900 flex items-center justify-center font-bold text-[10px] text-white">
                AL
              </div>
              <div className="w-7 h-7 rounded-full bg-emerald-600 border-2 border-slate-900 flex items-center justify-center font-bold text-[10px] text-white">
                AM
              </div>
            </div>
            <span>Trusted across universities, enterprise academies & certification boards</span>
          </div>
        </div>

        {/* Right Side: Auth Glass Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="bg-slate-900/80 border border-slate-800/90 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden">
            {/* Top decorative gradient line */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500" />

            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-glow-indigo">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white leading-tight">ExamSphere</h3>
                  <span className="text-[11px] text-slate-400 font-medium">Enterprise Assessment Suite</span>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Secure SSL
              </span>
            </div>

            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white tracking-tight">Sign In</h2>
              <p className="text-slate-400 text-xs sm:text-sm mt-1">
                Enter your credentials to access your assessment dashboard.
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300 font-medium leading-relaxed">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Username or Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    value={usernameOrEmail}
                    onChange={(e) => setUsernameOrEmail(e.target.value)}
                    placeholder="e.g. admin or student@examportal.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-800/60 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Password
                  </label>
                  <Link to="/forgot-password" className="text-xs font-medium text-indigo-400 hover:text-indigo-300">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-800/60 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl text-sm shadow-glow-indigo transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2 btn-shimmer"
              >
                {isLoading ? 'Authenticating...' : 'Sign In to Portal'}
                {!isLoading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Quick Demo Credentials Buttons */}
            <div className="mt-6 pt-5 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>One-Click Demo Credentials:</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillCredentials('admin', 'admin123')}
                  className="px-2 py-2 text-xs font-semibold rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 transition-colors text-center"
                >
                  Super Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillCredentials('instructor', 'instructor123')}
                  className="px-2 py-2 text-xs font-semibold rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 transition-colors text-center"
                >
                  Instructor
                </button>
                <button
                  type="button"
                  onClick={() => fillCredentials('student', 'student123')}
                  className="px-2 py-2 text-xs font-semibold rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 transition-colors text-center"
                >
                  Student
                </button>
              </div>
            </div>

            <div className="mt-5 text-center text-xs text-slate-400">
              New student candidate?{' '}
              <Link to="/register" className="font-semibold text-indigo-400 hover:text-indigo-300">
                Register Student Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
