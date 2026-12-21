import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { setExamCameraStream, stopExamCameraStream } from '../../services/examProctoring';
import { Examination } from '../../types';
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  Award,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Play,
  Lock,
} from 'lucide-react';

export const ExamInstructions: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [exam, setExam] = useState<Examination | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [cameraConsent, setCameraConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchExam = async () => {
      try {
        setLoading(true);
        const data = await api.getExamById(Number(id));
        setExam(data);
      } catch (e: any) {
        setError(e.message || 'Failed to load examination');
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchExam();
  }, [id]);

  const handleStartExam = async () => {
    if (!agreed || !cameraConsent) {
      setError('Confirm the examination rules and camera consent before continuing.');
      return;
    }
    let cameraStream: MediaStream | null = null;
    try {
      setStarting(true);
      setError(null);
      if (!document.documentElement.requestFullscreen || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('This browser does not support the required fullscreen and camera checks. Use an up-to-date browser.');
      }
      await document.documentElement.requestFullscreen();
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setExamCameraStream(cameraStream);
      const res = await api.startExam(Number(id));
      navigate(`/student/attempts/${res.attempt_id}/runner`);
    } catch (err: any) {
      if (cameraStream) {
        stopExamCameraStream();
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen().catch(() => undefined);
      }
      setError(err.message || 'Failed to start examination session');
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="p-8 text-center text-slate-500">
        Examination details not found.
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to="/student/dashboard"
          className="p-2.5 bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
            {exam.subject_name} ({exam.subject_code})
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-heading mt-0.5">
            {exam.title}
          </h1>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-xs text-red-300 font-medium">
          {error}
        </div>
      )}

      {/* KPI Overview Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <Clock className="w-5 h-5 text-indigo-400 mx-auto mb-1" />
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Duration</p>
          <h4 className="text-xl font-extrabold text-white mt-1 font-heading">{exam.duration_minutes} Mins</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <Award className="w-5 h-5 text-purple-400 mx-auto mb-1" />
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total Marks</p>
          <h4 className="text-xl font-extrabold text-white mt-1 font-heading">{exam.total_marks}</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Passing Score</p>
          <h4 className="text-xl font-extrabold text-emerald-400 mt-1 font-heading">{exam.passing_marks}</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <AlertTriangle className="w-5 h-5 text-amber-400 mx-auto mb-1" />
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Negative Mark</p>
          <h4 className="text-xl font-extrabold text-amber-400 mt-1 font-heading">
            {exam.negative_marking > 0 ? `-${exam.negative_marking}` : '0.00'}
          </h4>
        </div>
      </div>

      {/* Rules and Code of Conduct */}
      <div className="bg-slate-900/80 rounded-3xl border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 backdrop-blur">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-5 h-5 text-indigo-400" />
            <h3 className="text-base font-bold text-white font-heading">Examination Rules & Syllabus Scope</h3>
          </div>
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 text-xs sm:text-sm text-slate-300 whitespace-pre-line leading-relaxed">
            {exam.instructions || 'Standard examination conditions apply.'}
          </div>
        </div>

        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 space-y-2 text-xs text-amber-300">
          <div className="flex items-center gap-2 font-bold">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Server-Synchronized Integrity Rules</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-amber-200/90 leading-relaxed pl-1 text-[11px] sm:text-xs">
            <li>The countdown timer starts on the server immediately once you click <strong>Begin Examination Session</strong>.</li>
            <li>Your answers are continuously auto-saved asynchronously to prevent accidental loss.</li>
            <li>If you refresh or disconnect, you can resume as long as your remaining time has not expired.</li>
            <li>When the countdown timer elapses, the examination automatically locks and submits.</li>
            <li>Keep this exam in fullscreen and do not switch tabs or windows. Three detected focus/fullscreen warnings are allowed; a fourth violation automatically submits.</li>
            <li>The timer continues at its fixed server-set rate when the page loses focus; time is not paused or extended.</li>
            <li>Browser monitoring is best-effort and may not detect app switching on every device. It cannot lock the operating system or prove misconduct.</li>
          </ul>
        </div>

        {/* Confirmation Checkbox */}
        <div className="pt-2">
          <label className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-950/60 border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700"
            />
            <span className="text-xs text-slate-300 font-medium leading-relaxed">
              I certify that I am the registered candidate and agree to submit independent responses in accordance with academic integrity protocols.
            </span>
          </label>
          <label className="mt-3 flex items-start gap-3.5 p-4 rounded-2xl bg-slate-950/60 border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={cameraConsent}
              onChange={(e) => setCameraConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700"
            />
            <span className="text-xs text-slate-300 font-medium leading-relaxed">
              I consent to camera access for this exam. The live preview stays in my browser; video and images are not recorded or uploaded. The platform only checks whether the camera remains available.
            </span>
          </label>
        </div>

        {/* Action Buttons */}
        {(!agreed || !cameraConsent) && (
          <p role="status" className="text-xs text-amber-300">
            Check both consent boxes to enable the start button. After you click it, allow camera access and fullscreen in your browser.
          </p>
        )}
        <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
          <Link
            to="/student/dashboard"
            className="text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            Cancel & Return
          </Link>
          <button
            onClick={handleStartExam}
            disabled={!agreed || !cameraConsent || starting}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-glow-indigo transition-all disabled:opacity-40 disabled:cursor-not-allowed btn-shimmer"
          >
            <Play className="w-4 h-4" />
            {starting ? 'Securing Session...' : 'Begin Examination Session'}
          </button>
        </div>
      </div>
    </div>
  );
};
