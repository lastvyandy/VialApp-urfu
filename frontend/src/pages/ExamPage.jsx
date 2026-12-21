import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  Clock,
  AlertTriangle,
  Repeat,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { readDraft, writeDraft, clearDraft, secondsRemaining, correctionQuestions, questionRevisions, sameRevisions } from '../services/examSession.js';
import { apiFetch } from '../api';
import { getExam } from '../services/examService';
import ExamNavigator from '../components/exams/ExamNavigator';
import QuestionCard from '../components/exams/QuestionCard';
import ExamResult from '../components/exams/ExamResult';

export default function ExamPage() {
  const { testId } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const mode = params.get('mode') === 'study' ? 'study' : 'exam';
  return <ExamSession key={`${user.id}:${testId}:${mode}`} testId={testId} initialMode={mode} draftKey={`vialapp:attempt:${user.id}:${testId}:${mode}`} />;
}

function ExamSession({ testId, initialMode, draftKey }) {
  const navigate = useNavigate();
  const { tr } = useLanguage();

  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [checkedQuestions, setCheckedQuestions] = useState({});
  const [resultData, setResultData] = useState(null);
  const [reviewMode, setReviewMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [revisionConflict, setRevisionConflict] = useState(false);
  const [notice, setNotice] = useState('');

  const [currentMode, setCurrentMode] = useState(initialMode);
  const [isErrorPractice, setIsErrorPractice] = useState(false);
  const originalQuestionsRef = useRef([]);

  const [timeLeft, setTimeLeft] = useState(45 * 60);
  const [deadline, setDeadline] = useState(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [exitTarget, setExitTarget] = useState('/examenes');
  const submittingRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  

  useEffect(() => {
    let active = true;

    async function loadExam() {
      setLoading(true);
      setError('');
      try {
        const data = await getExam(testId, initialMode);
        if (!active) return;
        const qs = data.questions || [];
        setExam(data);
        setQuestions(qs);
        originalQuestionsRef.current = qs;
        const previousDraft = readDraft(draftKey);
        const saved = previousDraft && sameRevisions(previousDraft.revisions, qs) ? previousDraft : null;
        if (previousDraft && !saved) {
          clearDraft(draftKey);
          setNotice(tr('Las preguntas se actualizaron. Se inició un nuevo intento.', 'Questions were updated. A new attempt was started.'));
        }
        const duration = qs.length <= 15 ? 15 * 60 : 45 * 60;
        const end = Number.isFinite(saved?.deadline) ? saved.deadline : Date.now() + duration * 1000;
        setDeadline(end);
        setTimeLeft(secondsRemaining(end));
        if (saved) {
          const valid = new Set(qs.map(q => String(q.id)));
          setAnswers(Object.fromEntries(Object.entries(saved.answers || {}).filter(([id, value]) => valid.has(id) && Array.isArray(value))));
          setCheckedQuestions(saved.checkedQuestions || {});
          setCurrentIndex(Math.max(0, Math.min(qs.length - 1, Number.isInteger(saved.currentIndex) ? saved.currentIndex : 0)));
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadExam();
    return () => {
      active = false;
    };
  }, [testId, initialMode, draftKey]);

  const handleSubmitExam = useCallback(async () => {
    if (submittingRef.current || resultData || isErrorPractice) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const payload = {
        mode: currentMode,
        revisions: questionRevisions(originalQuestionsRef.current),
        answers: Object.entries(answers).map(([qId, resp]) => ({
          question_id: Number(qId),
          respuestas: resp,
        })),
      };
      const res = await apiFetch(`/tests/${testId}/submit`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      clearDraft(draftKey);
      setQuestions(qs => correctionQuestions(qs, res.resultados || []));
      setResultData(res);
      setReviewMode(false);
    } catch (err) {
      setRevisionConflict(err.status === 409);
      setSubmitError(err.message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [answers, currentMode, testId, resultData, isErrorPractice, draftKey]);

  const examActive =
    currentMode === 'exam' && !resultData && !reviewMode && !loading &&
    !error && !!exam && questions.length > 0 && !isErrorPractice;
  useEffect(() => {
    if (!examActive || !deadline) return;
    const tick = () => setTimeLeft(secondsRemaining(deadline));
    tick();
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [examActive, deadline]);

  useEffect(() => {
    if (!loading && exam && !resultData && !isErrorPractice && !error) {
      writeDraft(draftKey, { answers, checkedQuestions, currentIndex, deadline, revisions: questionRevisions(originalQuestionsRef.current) });
    }
  }, [draftKey, loading, exam, resultData, isErrorPractice, error, answers, checkedQuestions, currentIndex, deadline]);

  useEffect(() => {
    if (!exam || resultData || reviewMode || isErrorPractice || !Object.keys(answers).length) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    const interceptLink = event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.target || link.hasAttribute('download')) return;
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin || target.href === window.location.href) return;
      event.preventDefault();
      event.stopPropagation();
      setExitTarget(target.pathname + target.search + target.hash);
      setShowExitConfirm(true);
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', interceptLink, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', interceptLink, true);
    };
  }, [exam, resultData, reviewMode, isErrorPractice, answers]);

  useEffect(() => {
    if (!examActive || timeLeft !== 0 || submittingRef.current || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    setNotice(tr(
      'El tiempo ha finalizado. Calificando tus respuestas.',
      'Time is up. Grading your answers.'
    ));
    void handleSubmitExam();
  }, [examActive, timeLeft, handleSubmitExam, tr]);

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div role="status" className="p-10 text-center text-sm font-bold">
        {tr('Cargando simulación...', 'Loading exam simulation...')}
      </div>
    );
  }

  if (error || !exam || questions.length === 0) {
    return (
      <div role="alert" className="mx-auto mt-8 max-w-xl rounded-2xl bg-red-50 p-6 text-center text-sm font-bold text-red-600">
        {error || tr('No se encontraron preguntas para este examen.', 'No questions found for this exam.')}
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const selected = answers[currentQ.id] || [];
  const showImmediateFeedback =
    reviewMode || (currentMode === 'study' && checkedQuestions[currentQ.id]);

  const toggleOption = (letter) => {
    if (submitting || (currentMode === 'exam' && timeLeft === 0)) return;
    if (resultData && !reviewMode) return;
    if (reviewMode) return;
    if (currentMode === 'study' && checkedQuestions[currentQ.id]) return;

    setAnswers((prev) => {
      const current = prev[currentQ.id] || [];
      if (!currentQ.is_multiple) {
        return { ...prev, [currentQ.id]: [letter] };
      }
      const next = current.includes(letter)
        ? current.filter((l) => l !== letter)
        : [...current, letter];
      return { ...prev, [currentQ.id]: next };
    });
  };

  const handleReset = () => {
    autoSubmittedRef.current = false;
    clearDraft(draftKey);
    setSubmitError('');
    setRevisionConflict(false);
    setNotice('');
    setQuestions(originalQuestionsRef.current);
    setAnswers({});
    setCheckedQuestions({});
    setResultData(null);
    setReviewMode(false);
    setIsErrorPractice(false);
    setCurrentMode(initialMode);
    setCurrentIndex(0);
    const totalDuration = originalQuestionsRef.current.length <= 15 ? 15 * 60 : 45 * 60;
    setTimeLeft(totalDuration);
    setDeadline(Date.now() + totalDuration * 1000);
  };

  const startErrorPractice = () => {
    if (!resultData?.resultados) return;
    const failedIds = new Set(
      resultData.resultados.filter((r) => !r.is_correct).map((r) => r.question_id)
    );
    const failedQuestions = questions.filter((q) => failedIds.has(q.id));

    if (failedQuestions.length === 0) return;

    setQuestions(failedQuestions);
    setAnswers({});
    setCheckedQuestions({});
    setResultData(null);
    setReviewMode(false);
    setIsErrorPractice(true);
    setNotice('');
    setCurrentMode('study');
    setCurrentIndex(0);
  };

  if (resultData && !reviewMode) {
    return (
      <ExamResult
        exam={exam}
        resultData={resultData}
        onPracticeMistakes={startErrorPractice}
        onReview={() => {
          setCurrentIndex(0);
          setReviewMode(true);
        }}
        onRetry={handleReset}
        onBackToExams={() => navigate('/examenes')}
      />
    );
  }

  const isTimerUrgent = currentMode === 'exam' && timeLeft <= 180;

  return (
    <div className="mx-auto max-w-4xl pt-6">
      {notice && <p role="status" className="mb-4 rounded-xl bg-[#EAF1FF] p-3 text-sm text-[#173B63]">{notice}</p>}
      {submitError && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600">{submitError}<button type="button" disabled={submitting} onClick={revisionConflict ? () => { clearDraft(draftKey); window.location.reload(); } : handleSubmitExam} className="ml-3 font-bold underline">{revisionConflict ? tr('Reiniciar intento', 'Restart attempt') : tr('Reintentar envío', 'Retry submission')}</button></div>}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-label={tr('Salir del examen', 'Leave exam')} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-amber-600 font-black text-base">
              <AlertTriangle className="h-5 w-5" />
              <span>{tr('¿Abandonar el examen?', 'Quit exam session?')}</span>
            </div>
            <p className="text-xs text-[#516B88] leading-relaxed">
              {tr(
                'Puedes conservar las respuestas de este intento en esta pestaña o descartarlas. El temporizador seguirá avanzando.',
                'You can keep this attempt in this tab or discard its answers. The timer will keep running.'
              )}
            </p>
            <div className="flex flex-wrap gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#516B88] hover:bg-slate-50"
              >
                {tr('Continuar examen', 'Continue exam')}
              </button>
              <button type="button" onClick={() => navigate(exitTarget)} className="vial-primary rounded-xl px-4 py-2 text-xs font-bold">{tr('Guardar y salir', 'Save and leave')}</button>
              <button
                type="button"
                onClick={() => { clearDraft(draftKey); navigate(exitTarget); }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black text-white hover:bg-red-700"
              >
                {tr('Sí, abandonar', 'Yes, quit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {isErrorPractice && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-green-200 bg-[#EAF8F1] p-3 text-xs text-[#0F6B50]">
          <div className="flex items-center gap-2 font-black">
            <Repeat className="h-4 w-4" />
            <span>
              {tr(
                'Modo Refuerzo Activo: Repasando únicamente preguntas en que te equivocaste',
                'Reinforcement Mode Active: Reviewing only your missed questions'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="text-[11px] font-bold text-[#14966F] underline"
          >
            {tr('Restaurar examen completo', 'Restore full exam')}
          </button>
        </div>
      )}

      {/* Cabecera */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (resultData || reviewMode || isErrorPractice) navigate('/examenes');
            else { setExitTarget('/examenes'); setShowExitConfirm(true); }
          }}
          className="inline-flex items-center gap-1.5 text-xs font-black text-[#2457D6] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {tr('Salir al menú', 'Back to menu')}
        </button>

        <div className="flex items-center gap-2">
          {currentMode === 'exam' && !reviewMode && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black transition ${
                isTimerUrgent
                  ? 'bg-red-100 text-red-700 animate-pulse'
                  : 'bg-[#EAF1FF] text-[#2457D6]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          )}

          <span className="rounded-full bg-[#EAF1FF] px-3 py-1 text-xs font-black text-[#2457D6]">
            {reviewMode
              ? tr('Revisión Detallada', 'Detailed Review')
              : isErrorPractice
                ? tr('Práctica de Fallos', 'Mistake Practice')
                : currentMode === 'study'
                  ? tr('Modo Estudio', 'Study Mode')
                  : tr('Modo Examen', 'Exam Mode')}
          </span>

          <span className="rounded-full border border-[#D8E1EF] bg-white px-3 py-1 text-xs font-bold text-[#647084]">
            {tr('Pregunta', 'Question')} {currentIndex + 1} {tr('de', 'of')} {questions.length}
          </span>
        </div>
      </div>

      {!reviewMode && !isErrorPractice && <p className="mb-3 text-xs text-[#516B88]">{tr('Tu progreso se conserva en esta pestaña si vuelves al examen.', 'Your progress is saved in this tab if you return to the exam.')}</p>}
      {/* Tarjeta de Pregunta */}
      <div className="rounded-3xl border border-[#D8E1EF] bg-white p-6 sm:p-8 shadow-xs">
        

      <QuestionCard
        question={currentQ}
        selected={selected}
        showImmediateFeedback={showImmediateFeedback}
        onSelectOption={toggleOption}
        disabled={submitting || reviewMode || (currentMode === 'exam' && timeLeft === 0)}
      />


        {/* Controles */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E1EF] px-4 py-2.5 text-xs font-bold text-[#46566E] disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            {tr('Anterior', 'Previous')}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {currentMode === 'study' && !reviewMode && !checkedQuestions[currentQ.id] && (
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={() =>
                  setCheckedQuestions((prev) => ({ ...prev, [currentQ.id]: true }))
                }
                className="rounded-xl bg-[#14966F] px-4 py-2.5 text-xs font-black text-white hover:bg-[#0F6B50] disabled:opacity-40 transition"
              >
                {tr('Comprobar respuesta', 'Check Answer')}
              </button>
            )}

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => i + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2457D6] px-5 py-2.5 text-xs font-black text-white hover:bg-blue-700 transition"
              >
                {tr('Siguiente', 'Next')}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : reviewMode ? (
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="rounded-xl bg-[#173B63] px-5 py-2.5 text-xs font-black text-white"
              >
                {tr('Volver al Resumen', 'Back to Summary')}
              </button>
            ) : isErrorPractice ? (
              <button
                type="button"
                disabled={!questions.every(q => checkedQuestions[q.id])}
                onClick={() => {
                  handleReset();
                  setNotice(tr('Repaso finalizado. Puedes iniciar otro intento.', 'Review complete. You can start another attempt.'));
                }}
                className="rounded-xl bg-[#14966F] px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
              >
                {tr('Finalizar Práctica de Fallos', 'Finish Mistake Practice')}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitExam}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#22B968] px-5 py-2.5 text-xs font-black text-white hover:bg-[#148449] transition shadow-md"
              >
                <Flag className="h-4 w-4" />
                {submitting
                  ? tr('Calificando...', 'Grading...')
                  : tr('Finalizar Examen', 'Submit Exam')}
              </button>
            )}
          </div>
        </div>
      </div>

      
    {/* Grilla */}
    <ExamNavigator
      questions={questions}
      answers={answers}
      currentIndex={currentIndex}
      onSelectQuestion={setCurrentIndex}
    />

        </div>
  );
}
