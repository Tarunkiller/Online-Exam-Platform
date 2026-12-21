import React, { lazy, Suspense, useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { AttemptStudentView, QuestionType } from '../../types';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  Clock,
  CheckCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Send,
  RotateCcw,
  AlertTriangle,
  Check,
  CheckCircle2,
  Sparkles,
  Camera,
  Maximize,
  ShieldAlert,
} from 'lucide-react';
import {
  getExamCameraStream,
  setExamCameraStream,
  stopExamCameraStream,
} from '../../services/examProctoring';

const CodeEditor = lazy(() =>
  import('../../components/CodeEditor').then((module) => ({ default: module.CodeEditor })),
);

const MAX_PROCTORING_WARNINGS = 3;
const DUPLICATE_EVENT_WINDOW_MS = 1500;

type CodingLanguage = 'python' | 'java';
type CodingSubmission = {
  language: CodingLanguage;
  source_code: string;
  language_sources?: Partial<Record<CodingLanguage, string>>;
};

export const ExamRunner: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();

  const [attemptData, setAttemptData] = useState<AttemptStudentView | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string[]>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<number, string>>({});
  const [codingSubmissions, setCodingSubmissions] = useState<Record<number, CodingSubmission>>({});
  const [codingRunResult, setCodingRunResult] = useState<{ passed: number; total: number; results: { passed: boolean; output: string; error: string; status: string }[] } | null>(null);
  const [runningCode, setRunningCode] = useState(false);
  const [markedForReview, setMarkedForReview] = useState<Record<number, boolean>>({});
  const [visitedQuestions, setVisitedQuestions] = useState<Record<number, boolean>>({});

  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [proctorReady, setProctorReady] = useState(false);
  const [proctoringWarningCount, setProctoringWarningCount] = useState(0);
  const [proctoringMessage, setProctoringMessage] = useState('');
  const [proctoringSyncError, setProctoringSyncError] = useState<string | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const deadlineMonotonicRef = useRef<number | null>(null);
  const cameraPreviewRef = useRef<HTMLVideoElement | null>(null);
  const proctoringWarningCountRef = useRef(0);
  const lastProctoringEventAtRef = useRef(0);
  const submitLockRef = useRef(false);
  const autoSubmitRef = useRef<() => void>(() => undefined);
  const cameraCleanupTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const fetchAttempt = async () => {
      try {
        setLoading(true);
        const data: AttemptStudentView = await api.getAttempt(Number(attemptId));
        setAttemptData(data);
        setRemainingSeconds(data.remaining_seconds);
        deadlineMonotonicRef.current = performance.now() + data.remaining_seconds * 1000;
        setProctoringWarningCount(data.proctoring_warning_count);
        proctoringWarningCountRef.current = data.proctoring_warning_count;
        const stream = getExamCameraStream();
        const hasActiveCamera = !!stream?.getVideoTracks().some((track) => track.readyState === 'live');
        setCameraStream(stream);
        setProctorReady(hasActiveCamera && !!document.fullscreenElement);

        // Preload saved answers
        const preSelected: Record<number, string[]> = {};
        const preShort: Record<number, string> = {};
        const preReview: Record<number, boolean> = {};

        if (data.saved_answers) {
          Object.values(data.saved_answers).forEach((ans) => {
            if (ans.selected_options && ans.selected_options.length > 0) {
              preSelected[ans.question_id] = ans.selected_options;
            }
            if (ans.short_answer_text && data.questions.find((q) => q.id === ans.question_id)?.question_type === 'coding') {
              try {
                const codingAnswer = JSON.parse(ans.short_answer_text);
                if ((codingAnswer.language === 'python' || codingAnswer.language === 'java') && typeof codingAnswer.source_code === 'string') {
                  const languageSources = (
                    codingAnswer.language_sources
                    && typeof codingAnswer.language_sources === 'object'
                  )
                    ? Object.fromEntries(
                      Object.entries(codingAnswer.language_sources).filter(
                        ([language, source]) =>
                          (language === 'python' || language === 'java') && typeof source === 'string',
                      ),
                    ) as Partial<Record<CodingLanguage, string>>
                    : {};
                  setCodingSubmissions((prev) => ({
                    ...prev,
                    [ans.question_id]: {
                      language: codingAnswer.language,
                      source_code: codingAnswer.source_code,
                      language_sources: {
                        ...languageSources,
                        [codingAnswer.language]: codingAnswer.source_code,
                      },
                    },
                  }));
                }
              } catch {
                setShortAnswers((prev) => ({ ...prev, [ans.question_id]: ans.short_answer_text! }));
              }
            } else if (ans.short_answer_text) {
              preShort[ans.question_id] = ans.short_answer_text;
            }
            if (ans.is_marked_for_review) {
              preReview[ans.question_id] = true;
            }
          });
        }
        setSelectedAnswers(preSelected);
        setShortAnswers(preShort);
        setMarkedForReview(preReview);

        if (data.questions.length > 0) {
          setVisitedQuestions({ [data.questions[0].id]: true });
        }
      } catch (err: any) {
        alert(err.message || 'Failed to load exam session');
        navigate('/student/dashboard');
      } finally {
        setLoading(false);
      }
    };
    if (attemptId) fetchAttempt();
  }, [attemptId]);

  useEffect(() => {
    const video = cameraPreviewRef.current;
    if (!video || !cameraStream) return;
    video.srcObject = cameraStream;
    void video.play().catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : 'Check browser camera settings.';
      setProctoringSyncError(`The local camera preview could not start: ${reason}`);
    });
    return () => {
      video.srcObject = null;
    };
  }, [cameraStream, proctorReady]);

  useEffect(() => {
    if (cameraCleanupTimeoutRef.current) {
      clearTimeout(cameraCleanupTimeoutRef.current);
      cameraCleanupTimeoutRef.current = null;
    }
    return () => {
      cameraCleanupTimeoutRef.current = setTimeout(() => {
        stopExamCameraStream();
        if (document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => undefined);
        }
      }, 0);
    };
  }, []);

  // Reconcile against a monotonic deadline so background-tab throttling cannot add time.
  useEffect(() => {
    if (!attemptData || deadlineMonotonicRef.current === null) return;

    const updateRemainingTime = () => {
      const remaining = Math.max(
        0,
        Math.ceil((deadlineMonotonicRef.current! - performance.now()) / 1000)
      );
      setRemainingSeconds(remaining);
      if (remaining === 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        autoSubmitRef.current();
      }
    };

    updateRemainingTime();
    timerRef.current = setInterval(updateRemainingTime, 1000);
    document.addEventListener('visibilitychange', updateRemainingTime);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener('visibilitychange', updateRemainingTime);
    };
  }, [attemptData?.attempt_id]);

  const handleAutoSubmit = async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await api.submitAttempt(Number(attemptId));
      navigate(`/student/results/${res.result_id}`);
    } catch (e: any) {
      alert('Examination session has completed.');
      navigate('/student/dashboard');
    }
  };
  autoSubmitRef.current = () => { void handleAutoSubmit(); };

  const handleFinalSubmit = async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await api.submitAttempt(Number(attemptId));
      navigate(`/student/results/${res.result_id}`);
    } catch (e: any) {
      alert(e.message || 'Submission error');
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const enableSecureSession = async () => {
    try {
      setProctoringSyncError(null);
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      let stream = cameraStream || getExamCameraStream();
      if (!stream?.getVideoTracks().some((track) => track.readyState === 'live')) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        setExamCameraStream(stream);
      }
      setCameraStream(stream);
      setProctorReady(true);
    } catch (error: any) {
      setProctoringSyncError(
        error?.message || 'Fullscreen and camera access are required to resume this exam.'
      );
    }
  };

  useEffect(() => {
    if (!proctorReady || !attemptId) return;

    const recordEvent = (
      eventType: 'tab_hidden' | 'window_blur' | 'fullscreen_exit' | 'camera_unavailable',
      countsAsWarning = true,
    ) => {
      const now = Date.now();
      if (countsAsWarning && now - lastProctoringEventAtRef.current < DUPLICATE_EVENT_WINDOW_MS) return;
      if (countsAsWarning) lastProctoringEventAtRef.current = now;

      let warningNumber = proctoringWarningCountRef.current;
      if (countsAsWarning) {
        warningNumber += 1;
        proctoringWarningCountRef.current = warningNumber;
        setProctoringWarningCount(warningNumber);
        setProctoringMessage(
          warningNumber <= MAX_PROCTORING_WARNINGS
            ? `Focus/fullscreen warning ${warningNumber} of ${MAX_PROCTORING_WARNINGS}. Return to the exam and remain in fullscreen.`
            : 'Warning limit exceeded. The exam is being submitted.'
        );
      }

      api.recordProctoringEvent(Number(attemptId), {
        event_type: eventType,
      }).catch((error: Error) => {
        setProctoringSyncError(`Could not sync an exam integrity event: ${error.message}`);
        if (countsAsWarning && warningNumber > MAX_PROCTORING_WARNINGS) {
          autoSubmitRef.current();
        }
      }).then((result) => {
        if (!result) return;
        proctoringWarningCountRef.current = result.warning_count;
        setProctoringWarningCount(result.warning_count);
        if (result.auto_submitted && result.result_id) {
          setSubmitting(true);
          submitLockRef.current = true;
          navigate(`/student/results/${result.result_id}`);
        }
      });

    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') recordEvent('tab_hidden');
    };
    const handleWindowBlur = () => recordEvent('window_blur');
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        recordEvent('fullscreen_exit');
        setProctorReady(false);
      }
    };
    const handleCameraEnded = () => {
      recordEvent('camera_unavailable', false);
      setProctoringMessage('Camera access was interrupted. Re-enable the camera and fullscreen to continue.');
      setCameraStream(null);
      setProctorReady(false);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('blur', handleWindowBlur);
    cameraStream?.getVideoTracks().forEach((track) => track.addEventListener('ended', handleCameraEnded));

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('blur', handleWindowBlur);
      cameraStream?.getVideoTracks().forEach((track) => track.removeEventListener('ended', handleCameraEnded));
    };
  }, [proctorReady, cameraStream, attemptId]);

  // Real-time answer auto-save
  const persistAnswer = async (
    questionId: number,
    opts?: string[],
    shortText?: string,
    isReview: boolean = false
  ) => {
    setSaveStatus('saving');
    try {
      await api.saveAnswer(Number(attemptId), {
        question_id: questionId,
        selected_options: opts || selectedAnswers[questionId] || [],
        short_answer_text: shortText !== undefined ? shortText : shortAnswers[questionId],
        is_marked_for_review: isReview,
      });
      setSaveStatus('saved');
    } catch (e) {
      setSaveStatus('error');
    }
  };

  const currentQuestion = attemptData?.questions[currentIndex];

  const handleSelectOption = (key: string) => {
    if (!currentQuestion) return;
    const qid = currentQuestion.id;
    let updated: string[];

    if (currentQuestion.question_type === 'multiple_select') {
      const prev = selectedAnswers[qid] || [];
      updated = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
    } else {
      updated = [key];
    }

    setSelectedAnswers((prev) => ({ ...prev, [qid]: updated }));
    persistAnswer(qid, updated, undefined, markedForReview[qid] || false);
  };

  const handleShortAnswerChange = (val: string) => {
    if (!currentQuestion) return;
    const qid = currentQuestion.id;
    setShortAnswers((prev) => ({ ...prev, [qid]: val }));
    persistAnswer(qid, undefined, val, markedForReview[qid] || false);
  };

  const currentCodingSubmission = (questionId: number) => {
    const saved = codingSubmissions[questionId];
    const question = attemptData?.questions.find((item) => item.id === questionId);
    const language: CodingLanguage = saved?.language || question?.coding_languages[0] || 'python';
    const languageSources = saved?.language_sources || {};
    const source_code = languageSources[language]
      ?? saved?.source_code
      ?? question?.starter_code[language]
      ?? '';
    return { language, source_code, language_sources: languageSources };
  };

  const handleCodingChange = (source_code: string) => {
    if (!currentQuestion) return;
    const qid = currentQuestion.id;
    const currentSubmission = currentCodingSubmission(qid);
    const language_sources = {
      ...currentSubmission.language_sources,
      [currentSubmission.language]: source_code,
    };
    const submission = { ...currentSubmission, source_code, language_sources };
    setCodingSubmissions((prev) => ({ ...prev, [qid]: submission }));
    setCodingRunResult(null);
    persistAnswer(qid, [], JSON.stringify(submission), markedForReview[qid] || false);
  };

  const handleCodingLanguageChange = (language: CodingLanguage) => {
    if (!currentQuestion) return;
    const qid = currentQuestion.id;
    const currentSubmission = currentCodingSubmission(qid);
    const language_sources = {
      ...currentSubmission.language_sources,
      [currentSubmission.language]: currentSubmission.source_code,
    };
    const source_code = language_sources[language]
      ?? currentQuestion.starter_code[language]
      ?? '';
    const submission = {
      language,
      source_code,
      language_sources: { ...language_sources, [language]: source_code },
    };
    setCodingSubmissions((prev) => ({ ...prev, [qid]: submission }));
    setCodingRunResult(null);
    persistAnswer(qid, [], JSON.stringify(submission), markedForReview[qid] || false);
  };

  const handleRunCode = async () => {
    if (!currentQuestion || !attemptId) return;
    setRunningCode(true);
    setCodingRunResult(null);
    try {
      const submission = currentCodingSubmission(currentQuestion.id);
      const result = await api.runCodingSample(Number(attemptId), {
        question_id: currentQuestion.id,
        language: submission.language,
        source_code: submission.source_code,
      });
      setCodingRunResult(result);
    } catch (error: any) {
      setCodingRunResult({
        passed: 0,
        total: 0,
        results: [{
          passed: false,
          output: '',
          error: error.message || 'Code execution failed.',
          status: 'Error',
        }],
      });
    } finally {
      setRunningCode(false);
    }
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    const qid = currentQuestion.id;
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[qid];
      return next;
    });
    setShortAnswers((prev) => {
      const next = { ...prev };
      delete next[qid];
      return next;
    });
    if (currentQuestion.question_type === 'coding') {
      const emptySubmission = {
        language: currentCodingSubmission(qid).language,
        source_code: '',
      };
      setCodingSubmissions((prev) => ({ ...prev, [qid]: emptySubmission }));
      persistAnswer(qid, [], JSON.stringify(emptySubmission), markedForReview[qid] || false);
    } else {
      persistAnswer(qid, [], '', markedForReview[qid] || false);
    }
  };

  const handleToggleMarkReview = () => {
    if (!currentQuestion) return;
    const qid = currentQuestion.id;
    const isNow = !markedForReview[qid];
    setMarkedForReview((prev) => ({ ...prev, [qid]: isNow }));
    const codingSubmission = currentQuestion.question_type === 'coding'
      ? codingSubmissions[qid] || currentCodingSubmission(qid)
      : undefined;
    persistAnswer(
      qid,
      codingSubmission ? [] : undefined,
      codingSubmission ? JSON.stringify(codingSubmission) : undefined,
      isNow
    );
  };

  const goToQuestion = (index: number) => {
    if (!attemptData || index < 0 || index >= attemptData.questions.length) return;
    setCurrentIndex(index);
    const targetQid = attemptData.questions[index].id;
    setVisitedQuestions((prev) => ({ ...prev, [targetQid]: true }));
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!attemptData || !currentQuestion) {
    return <div className="p-8 text-center text-slate-500">Session unavailable.</div>;
  }

  const answeredCount = Object.keys(selectedAnswers).filter(
    (k) => (selectedAnswers[Number(k)] || []).length > 0
  ).length + Object.keys(shortAnswers).filter((k) => shortAnswers[Number(k)]?.trim().length > 0).length
    + Object.keys(codingSubmissions).filter((k) => codingSubmissions[Number(k)]?.source_code.trim().length > 0).length;

  const totalQ = attemptData.questions.length;
  const reviewCount = Object.values(markedForReview).filter(Boolean).length;
  const unansweredCount = totalQ - answeredCount;

  if (!proctorReady) {
    return (
      <div className="min-h-[100dvh] w-full bg-slate-950 px-4 py-8 text-slate-100 flex items-center justify-center">
        <div className="w-full max-w-xl rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-indigo-500/10 p-3 text-indigo-300">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">{attemptData.exam_title}</h1>
              <p className="text-xs text-slate-400">Secure exam session required</p>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-4 py-3">
            <span className="text-xs font-semibold text-indigo-200">Time remaining (fixed)</span>
            <span className="font-mono text-lg font-bold text-indigo-200">{formatTime(remainingSeconds)}</span>
          </div>
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
            Return to fullscreen and enable your camera to continue. Your timer keeps running and is not paused or extended.
          </div>
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950 p-4">
            {cameraStream?.getVideoTracks().some((track) => track.readyState === 'live') ? (
              <video
                ref={cameraPreviewRef}
                autoPlay
                muted
                playsInline
                className="max-h-48 w-full rounded-xl bg-black object-cover"
                aria-label="Private local camera preview"
              />
            ) : (
              <Camera className="h-8 w-8 text-slate-500" />
            )}
            <p className="text-xs text-slate-400">Camera preview stays on this device; no video is recorded or uploaded.</p>
          </div>
          {proctoringWarningCount > 0 && (
            <p className="text-sm font-semibold text-amber-300">
              Focus/fullscreen warnings: {proctoringWarningCount} of {MAX_PROCTORING_WARNINGS} allowed
            </p>
          )}
          {proctoringSyncError && (
            <p role="alert" className="text-sm text-rose-300">{proctoringSyncError}</p>
          )}
          <button
            onClick={enableSecureSession}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-500"
          >
            <Maximize className="h-4 w-4" /> Return to fullscreen and enable camera
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-2 py-3 sm:px-4 sm:py-5 space-y-4 text-slate-100">
      {/* Top Banner: Title, Server Timer, Auto-Save Status */}
      <div className="bg-slate-900/90 border border-slate-800 px-4 sm:px-6 py-4 rounded-3xl shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4 sticky top-2 z-30 backdrop-blur-xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-400">
              Live Secure Examination
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white leading-tight font-heading">
            {attemptData.exam_title}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            Focus warnings: {proctoringWarningCount}/{MAX_PROCTORING_WARNINGS}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-1.5">
            <video
              ref={cameraPreviewRef}
              autoPlay
              muted
              playsInline
              className="h-7 w-12 sm:h-9 sm:w-14 rounded-lg bg-black object-cover"
              aria-label="Private local camera preview"
            />
            <span className="hidden sm:inline pr-1 text-[10px] font-semibold text-emerald-300">Camera on</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            {saveStatus === 'saving' && (
              <span className="text-amber-400 animate-pulse flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                Saving...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-emerald-400 flex items-center gap-1 text-[11px] font-semibold">
                <Check className="w-3.5 h-3.5" /> Answers Synced
              </span>
            )}
            {saveStatus === 'error' && <span className="text-rose-400">Sync Warning</span>}
          </div>

          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl font-mono font-bold text-sm border shadow-lg transition-colors ${
              remainingSeconds < 120
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 animate-pulse shadow-glow-rose'
                : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300 shadow-glow-indigo'
            }`}
          >
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>{formatTime(remainingSeconds)}</span>
          </div>

          <button
            onClick={() => setIsSubmitModalOpen(true)}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-glow-emerald transition-all flex items-center gap-1.5 btn-shimmer"
          >
            <Send className="w-3.5 h-3.5" /> Submit Exam
          </button>
        </div>
      </div>

      {proctoringMessage && (
        <div role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-medium text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{proctoringMessage} The fixed exam timer continues.</span>
        </div>
      )}
      {proctoringSyncError && (
        <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {proctoringSyncError}
        </div>
      )}

      {/* Main Grid: Question Content (Left) & Question Palette (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Left: Active Question Container */}
        <div className="lg:col-span-3 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 backdrop-blur">
          {/* Question Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-extrabold text-xs shadow-glow-indigo">
                Question {currentIndex + 1} of {totalQ}
              </span>
              <span className="text-xs uppercase font-mono px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 font-bold border border-slate-700/60">
                {currentQuestion.question_type.replace('_', ' ')}
              </span>
            </div>
            <span className="text-xs font-bold text-slate-400">
              Worth {currentQuestion.marks} Marks
            </span>
          </div>

          {/* Question Prompt */}
          <div>
            <p className="text-base sm:text-xl font-semibold text-white leading-relaxed font-heading">
              {currentQuestion.question_text}
            </p>
          </div>

          {/* Options Renderer */}
          <div className="space-y-3 pt-2">
            {currentQuestion.question_type === 'coding' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                    Language
                    <select
                      value={currentCodingSubmission(currentQuestion.id).language}
                      onChange={(e) => handleCodingLanguageChange(e.target.value as 'python' | 'java')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                    >
                      {currentQuestion.coding_languages.map((language) => (
                        <option key={language} value={language}>{language === 'python' ? 'Python' : 'Java'}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-slate-300">
                      {currentCodingSubmission(currentQuestion.id).language === 'python' ? 'main.py' : 'Main.java'}
                    </span>
                    <span>
                      {currentCodingSubmission(currentQuestion.id).language === 'python' ? 'Python runtime' : 'Java runtime'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunCode}
                    disabled={runningCode}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {runningCode
                      ? 'Compiling & running…'
                      : `Run ${currentCodingSubmission(currentQuestion.id).language === 'python' ? 'Python' : 'Java'} samples`}
                  </button>
                </div>
                <p className="text-xs text-slate-400">
                  Write your own solution. Sample tests are for practice; only hidden tests determine your coding score.
                </p>
                <Suspense
                  fallback={
                    <div className="flex h-[420px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-400">
                      Loading code editor…
                    </div>
                  }
                >
                  <CodeEditor
                    language={currentCodingSubmission(currentQuestion.id).language}
                    value={currentCodingSubmission(currentQuestion.id).source_code}
                    onChange={handleCodingChange}
                  />
                </Suspense>
                {codingRunResult && (
                  <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
                    <p className={codingRunResult.total > 0 && codingRunResult.passed === codingRunResult.total ? 'text-emerald-300' : 'text-amber-300'}>
                      {codingRunResult.total > 0
                        ? `${codingRunResult.passed}/${codingRunResult.total} sample tests passed`
                        : codingRunResult.results[0]?.error}
                    </p>
                    {codingRunResult.results.map((result, index) => (
                      <div key={index} className="border-t border-slate-800 pt-2 text-slate-400">
                        <p>{result.status}</p>
                        {result.output && <pre className="mt-1 whitespace-pre-wrap text-slate-300">{result.output}</pre>}
                        {result.error && <pre className="mt-1 whitespace-pre-wrap text-rose-300">{result.error}</pre>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : currentQuestion.question_type === 'short_answer' ? (
              <textarea
                rows={5}
                value={shortAnswers[currentQuestion.id] || ''}
                onChange={(e) => handleShortAnswerChange(e.target.value)}
                placeholder="Type your response clearly here..."
                className="w-full p-4 bg-slate-950/70 border border-slate-800 rounded-2xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            ) : (
              currentQuestion.options.map((opt) => {
                const isSelected = (selectedAnswers[currentQuestion.id] || []).includes(opt.option_key);
                return (
                  <div
                    key={opt.id}
                    onClick={() => handleSelectOption(opt.option_key)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-3.5 group ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500 shadow-glow-indigo text-white'
                        : 'bg-slate-950/50 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold transition-colors ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-800 border border-slate-700 text-slate-400 group-hover:text-white'
                      }`}
                    >
                      {opt.option_key}
                    </div>
                    <span className="text-sm font-medium leading-snug flex-1">
                      {opt.option_text}
                    </span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-400 flex-shrink-0" />}
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Action Controls */}
          <div className="pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={handleClearResponse}
                className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear Response
              </button>
              <button
                onClick={handleToggleMarkReview}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 ${
                  markedForReview[currentQuestion.id]
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30 shadow-glow-purple'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {markedForReview[currentQuestion.id] ? 'Marked for Review' : 'Mark for Review'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => goToQuestion(currentIndex - 1)}
                disabled={currentIndex === 0}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl disabled:opacity-40 transition-colors flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              {currentIndex < totalQ - 1 ? (
                <button
                  onClick={() => goToQuestion(currentIndex + 1)}
                  className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1 shadow-glow-indigo btn-shimmer"
                >
                  Save & Next <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => setIsSubmitModalOpen(true)}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1 shadow-glow-emerald btn-shimmer"
                >
                  Review & Final Submit
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Question Palette */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 backdrop-blur">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-slate-800 font-heading">
            Question Palette
          </h3>

          {/* Legend */}
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-lg bg-emerald-600 inline-block shadow-glow-emerald" /> Answered
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 inline-block text-center" /> Unanswered
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-lg bg-purple-600 inline-block shadow-glow-purple" /> For Review
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-lg bg-slate-800 border border-slate-700 inline-block" /> Not Visited
            </div>
          </div>

          {/* Palette Buttons */}
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 pt-2">
            {attemptData.questions.map((q, idx) => {
              const isAnswered =
                (selectedAnswers[q.id] || []).length > 0 || !!shortAnswers[q.id]?.trim()
                || !!codingSubmissions[q.id]?.source_code.trim();
              const isReview = markedForReview[q.id];
              const isCurrent = idx === currentIndex;
              const isVisited = visitedQuestions[q.id];

              let colorClasses = 'bg-slate-800 text-slate-400 border border-slate-700/60';
              if (isReview) {
                colorClasses = 'bg-purple-600 text-white border-purple-500 shadow-glow-purple';
              } else if (isAnswered) {
                colorClasses = 'bg-emerald-600 text-white border-emerald-500 shadow-glow-emerald';
              } else if (isVisited) {
                colorClasses = 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
              }

              return (
                <button
                  key={q.id}
                  onClick={() => goToQuestion(idx)}
                  className={`w-10 h-10 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${colorClasses} ${
                    isCurrent ? 'ring-2 ring-indigo-400 ring-offset-2 ring-offset-slate-900 scale-105' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Completion Progress Bar */}
          <div className="pt-4 border-t border-slate-800">
            <div className="flex justify-between text-xs text-slate-400 mb-1.5">
              <span>Overall Progress</span>
              <span className="font-bold text-white">
                {Math.round((answeredCount / totalQ) * 100)}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full transition-all duration-300 shadow-glow-emerald"
                style={{ width: `${(answeredCount / totalQ) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Final Submission Modal */}
      <ConfirmModal
        isOpen={isSubmitModalOpen}
        title="Finalize & Submit Examination"
        message={`You are about to finalize your attempt.
          Summary: ${answeredCount} answered, ${unansweredCount} unanswered, and ${reviewCount} marked for review.
          Once confirmed, your answers are sealed and evaluated immediately.`}
        confirmLabel={submitting ? 'Submitting & Grading...' : 'Confirm & Finalize'}
        variant="primary"
        onConfirm={handleFinalSubmit}
        onCancel={() => setIsSubmitModalOpen(false)}
      />
    </div>
  );
};
