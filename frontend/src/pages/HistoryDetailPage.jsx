import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getExamResult } from '../services/examService';
import QuestionImages from '../components/exams/QuestionImages';
import { questionContent } from '../services/questionLanguage';

export default function HistoryDetailPage() {
  const { resultId } = useParams();
  const { lang, tr, trExamName } = useLanguage();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [onlyMistakes, setOnlyMistakes] = useState(false);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError('');
    getExamResult(resultId).then(data => { if (active) setResult(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [resultId]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-8">
      <Link to="/historial" className="inline-flex items-center gap-2 text-sm font-semibold text-[#2457D6]"><ArrowLeft size={18} />{tr('Volver al historial', 'Back to history')}</Link>
      {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-600">{error}</p> : !result ? <p role="status">{tr('Cargando corrección...', 'Loading correction...')}</p> :
        <>
          <section className="rounded-2xl border border-[#DDE7F2] bg-white p-6">
            <h1 className="text-2xl font-bold text-[#173B63]">{trExamName(result.nombre_test)}</h1>
            <p className="mt-2 text-sm text-[#516B88]">{result.correctas}/{result.total_preguntas} {tr('correctas', 'correct')} · {result.puntaje}% · {result.aprobado ? tr('Aprobado', 'Passed') : tr('Reprobado', 'Failed')}</p>
            <label className="mt-4 flex items-center gap-2 text-sm text-[#516B88]"><input type="checkbox" checked={onlyMistakes} onChange={e => setOnlyMistakes(e.target.checked)} />{tr('Mostrar solo mis errores', 'Show mistakes only')}</label>
          </section>
          {result.detalles.filter(item => !onlyMistakes || !item.is_correct).map(item => {
            const content = questionContent(item, lang);
            return (
            <article key={item.question_id} className="rounded-2xl border border-[#DDE7F2] bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-bold">
                {item.is_correct ? <CheckCircle2 className="text-[#148449]" size={20} /> : <XCircle className="text-red-600" size={20} />}
                {item.is_correct ? tr('Correcta', 'Correct') : tr('Incorrecta', 'Incorrect')}
              </div>
              <h2 className="mt-3 font-semibold text-[#173B63]">{content.text}</h2>
              {content.fallback && <p className="mt-2 text-xs text-[#516B88]">Spanish original shown where an English translation is not available.</p>}
              <QuestionImages number={item.nro_pregunta} imageRef={item.image_ref} />
              <div className="mt-4 space-y-2">
                {Object.entries(content.alternatives).map(([letter, value]) => {
                  const correct = item.correct_answers?.includes(letter);
                  const chosen = item.selected_answers?.includes(letter);
                  return <p key={letter} className={`rounded-xl border border-[#DDE7F2] p-3 text-sm ${correct ? 'bg-[#EAF8F1] text-[#0F6B50]' : chosen ? 'bg-red-50 text-red-600' : 'text-[#516B88]'}`}>
                    {letter}) {value}{chosen && <strong className="ml-2">({tr('Tu respuesta', 'Your answer')})</strong>}{correct && <strong className="ml-2">({tr('Correcta', 'Correct')})</strong>}
                  </p>;
                })}
              </div>
              {content.explanation && <p className="mt-4 rounded-xl bg-[#F4F7FB] p-3 text-sm text-[#516B88]">{content.explanation}</p>}
            </article>
            );
          })}
          {!result.detalles.some(item => !onlyMistakes || !item.is_correct) && <p className="rounded-xl bg-white p-5 text-sm">{tr('No hay respuestas para mostrar.', 'No answers to display.')}</p>}
        </>}
    </div>
  );
}
