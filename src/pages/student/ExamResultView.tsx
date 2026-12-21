import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { StudentResultDetail } from '../../types';
import confetti from 'canvas-confetti';
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  Printer,
  ArrowLeft,
  HelpCircle,
  User,
  BookOpen,
  Sparkles,
} from 'lucide-react';

export const ExamResultView: React.FC = () => {
  const { resultId } = useParams<{ resultId: string }>();
  const [result, setResult] = useState<StudentResultDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchResult = async () => {
      try {
        setLoading(true);
        const data = await api.getResultDetail(Number(resultId));
        setResult(data);

        // Fire celebration confetti if candidate passed!
        if (data.is_passed) {
          confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.55 },
          });
        }
      } catch (e: any) {
        setError(e.message || 'Failed to load examination result');
      } finally {
        setLoading(false);
      }
    };
    if (resultId) fetchResult();
  }, [resultId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-xl">
        <div className="p-3 bg-rose-500/10 text-rose-400 rounded-2xl w-12 h-12 flex items-center justify-center mx-auto border border-rose-500/20">
          <XCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white font-heading">Scorecard Withheld or Unavailable</h2>
        <p className="text-xs text-slate-400 leading-relaxed max-w-md mx-auto">
          {error || 'This result scorecard cannot be retrieved.'}
        </p>
        <Link
          to="/student/dashboard"
          className="inline-block px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-glow-indigo transition-all"
        >
          Return to Candidate Dashboard
        </Link>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-slate-100">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Link
          to="/student/dashboard"
          className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-2xl text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1.5 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>

        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-semibold text-xs rounded-2xl shadow-sm transition-colors"
        >
          <Printer className="w-4 h-4 text-indigo-400" /> Print Official Scorecard
        </button>
      </div>

      {/* Main Score Hero Card */}
      <div
        className={`rounded-3xl border p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl ${
          result.is_passed
            ? 'bg-gradient-to-br from-emerald-50 via-white to-teal-50 border-emerald-200 shadow-glow-emerald'
            : 'bg-gradient-to-br from-rose-50 via-white to-red-50 border-rose-200 shadow-glow-rose'
        }`}
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-amber-50 backdrop-blur border border-amber-200">
                Official Examination Scorecard
              </span>
              {result.is_passed && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                  <Sparkles className="w-3.5 h-3.5" /> Certified
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight font-heading mt-2">
              {result.exam_title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
              Subject: <span className="text-white font-semibold">{result.subject_name}</span> • Candidate:{' '}
              <span className="text-white font-semibold">{result.student_name}</span> ({result.student_email})
            </p>
          </div>

          <div className="flex items-center gap-6 bg-white/85 backdrop-blur rounded-3xl p-5 sm:p-6 border border-orange-100">
            <div className="text-center">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 block">Score</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-white mt-1 block font-heading">
                {result.obtained_marks} / {result.total_marks}
              </span>
            </div>
            <div className="w-[1px] h-12 bg-slate-800" />
            <div className="text-center">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 block">Percent</span>
              <span className="text-2xl sm:text-3xl font-extrabold gradient-text mt-1 block font-heading">
                {result.percentage}%
              </span>
            </div>
            <div className="w-[1px] h-12 bg-slate-800" />
            <div className="text-center">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 block">Status</span>
              <span
                className={`text-xs font-black px-3 py-1 rounded-full inline-block mt-2 ${
                  result.is_passed
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-glow-emerald'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30 shadow-glow-rose'
                }`}
              >
                {result.is_passed ? 'PASSED' : 'FAILED'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total Questions</p>
          <h4 className="text-xl font-extrabold text-white mt-1 font-heading">{result.total_questions}</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Attempted</p>
          <h4 className="text-xl font-extrabold text-indigo-400 mt-1 font-heading">{result.attempted_questions}</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Correct</p>
          <h4 className="text-xl font-extrabold text-emerald-400 mt-1 font-heading">{result.correct_answers}</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Incorrect</p>
          <h4 className="text-xl font-extrabold text-rose-400 mt-1 font-heading">{result.incorrect_answers}</h4>
        </div>
        <div className="bg-slate-900/70 p-4 rounded-3xl border border-slate-800 shadow-lg text-center backdrop-blur col-span-2 sm:col-span-1">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Time Taken</p>
          <h4 className="text-xl font-extrabold text-slate-200 mt-1 font-heading">
            {Math.floor(result.time_taken_seconds / 60)}m {result.time_taken_seconds % 60}s
          </h4>
        </div>
      </div>

      {/* Detailed Question Review */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-white font-heading">
          Question-by-Question Evaluation Breakdown
        </h2>

        <div className="space-y-4">
          {result.questions_review.map((item, idx) => (
            <div
              key={item.question_id}
              className={`bg-slate-900/80 rounded-3xl border p-6 shadow-xl space-y-4 backdrop-blur ${
                item.is_correct
                  ? 'border-emerald-500/30'
                  : item.marks_awarded < 0
                  ? 'border-rose-500/30'
                  : 'border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 font-bold flex items-center justify-center text-xs border border-slate-700">
                    #{idx + 1}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 font-bold border border-slate-700">
                    {item.question_type.replace('_', ' ')}
                  </span>
                </div>

                <div>
                  <span
                    className={`font-black text-xs px-3 py-1 rounded-full ${
                      item.is_correct
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-glow-emerald'
                        : item.marks_awarded < 0
                        ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {item.marks_awarded > 0 ? `+${item.marks_awarded}` : item.marks_awarded} / {item.possible_marks} Marks
                  </span>
                </div>
              </div>

              <p className="text-base font-semibold text-white leading-relaxed font-heading">
                {item.question_text}
              </p>

              {/* Options Breakdown */}
              {item.options && item.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  {item.options.map((opt) => {
                    const isCandidateChoice = (item.student_selected_options || []).includes(opt.option_key);
                    const isCorrectKey = item.correct_options.includes(opt.option_key);

                    let styling = 'bg-slate-950/50 border-slate-800 text-slate-300';
                    if (isCorrectKey) {
                      styling = 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 font-semibold';
                    } else if (isCandidateChoice && !isCorrectKey) {
                      styling = 'bg-rose-500/15 border-rose-500/40 text-rose-200 font-semibold';
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-2.5 ${styling}`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center text-[10px] font-bold ${
                              isCorrectKey
                                ? 'bg-emerald-500 text-slate-950'
                                : isCandidateChoice
                                ? 'bg-rose-500 text-white'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {opt.option_key}
                          </span>
                          <span>{opt.option_text}</span>
                        </div>

                        <div className="text-[10px]">
                          {isCandidateChoice && (
                            <span className="font-extrabold text-white bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
                              Your Answer
                            </span>
                          )}
                          {isCorrectKey && !isCandidateChoice && (
                            <span className="text-emerald-400 font-bold ml-1">
                              (Correct Answer)
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Short Answer evaluation */}
              {(item.question_type === 'short_answer' || item.question_type === 'coding') && (
                <div className="space-y-2 pt-2 text-xs">
                  <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                    <span className="font-bold text-slate-400 block mb-1">
                      {item.question_type === 'coding'
                        ? `Your Submitted Code${item.coding_language ? ` (${item.coding_language})` : ''}:`
                        : 'Your Submitted Response:'}
                    </span>
                    {item.question_type === 'coding' ? (
                      <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-slate-200">
                        {item.student_short_answer || 'No response submitted.'}
                      </pre>
                    ) : (
                      <p className="text-slate-200 whitespace-pre-line">{item.student_short_answer || 'No response submitted.'}</p>
                    )}
                  </div>
                  {item.instructor_feedback && (
                    <div className="bg-indigo-500/10 p-3.5 rounded-2xl border border-indigo-500/20">
                      <span className="font-bold text-indigo-400 block mb-1">Instructor Review & Feedback:</span>
                      <p className="text-indigo-200">{item.instructor_feedback}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Explanation Note */}
              {item.explanation && (
                <div className="bg-slate-950/60 rounded-2xl p-3.5 border border-slate-800/80 text-xs text-slate-400 leading-relaxed">
                  <span className="font-bold text-slate-200">Explanation & Conceptual Key:</span> {item.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
