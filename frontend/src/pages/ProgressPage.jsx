import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart3, BookOpen, CheckCircle2, ClipboardList, Flame, Target, Trophy, TrendingUp, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import useQuickExam from '../hooks/useQuickExam';
import { apiFetch } from '../api';

const panel = 'rounded-2xl border border-[#DDE7F2] bg-white p-5 shadow-xs sm:p-6';
const button = 'vial-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50';

function Metric({ icon: Icon, label, value, detail }) {
  return (
    <article className="rounded-2xl border border-[#DDE7F2] bg-white p-4 shadow-xs">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#516B88]">
        <span className="rounded-lg bg-[#EAF1FF] p-2 text-[#2457D6]"><Icon size={18}/></span>{label}
      </div>
      <p className="mt-3 text-2xl font-bold tabular-nums text-[#173B63]">{value}</p>
      {detail && <p className="mt-1 text-xs text-[#516B88]">{detail}</p>}
    </article>
  );
}

function PerformanceChart({ values, lang, tr }) {
  return (
    <section className={panel}>
      <div className="flex items-center gap-2"><TrendingUp size={20} className="text-[#2457D6]"/><h2 className="font-bold text-[#173B63]">{tr('Evolución de resultados', 'Score trend')}</h2></div>
      <p className="mt-1 text-xs text-[#516B88]">{tr('Últimos 10 intentos del período', 'Latest 10 attempts in this period')}</p>
      <div className="mt-5 flex items-stretch gap-2">
        <div className="flex w-9 shrink-0 flex-col justify-between pb-9 text-right text-[11px] text-[#516B88]"><span>100%</span><span>50%</span><span>0%</span></div>
        <div className="min-w-0 flex-1">
          <div className="relative flex h-44 items-end justify-around gap-1 border-b border-[#DDE7F2] px-1 sm:gap-3">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 border-t border-[#DDE7F2]"/>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[#DDE7F2]"/>
            {values.map((item, i) => <Link to={`/historial/${item.id}`} key={item.id} aria-label={`${tr('Intento', 'Attempt')} ${i + 1}: ${item.puntaje}%`} title={new Date(item.fecha).toLocaleString(lang === 'en' ? 'en-US' : 'es-CL') + ` · ${item.puntaje}%`} className="relative flex h-full min-w-0 flex-1 items-end justify-center">
              <span className="relative min-h-px w-full max-w-12 rounded-t-md bg-[#2457D6] opacity-85 hover:opacity-100" style={{ height: `${item.puntaje}%` }}>
                <span className={`absolute inset-x-0 text-center text-[10px] font-bold sm:text-xs ${item.puntaje >= 20 ? 'top-1 text-white' : '-top-5 text-[#2457D6]'}`}>{item.puntaje}</span>
              </span>
            </Link>)}
          </div>
          <div className="flex justify-around gap-1 px-1 pt-2 sm:gap-3">{values.map((item, i) => <span key={item.id} className="flex-1 text-center text-[10px] text-[#516B88]">{i + 1}</span>)}</div>
          <p className="text-center text-[11px] text-[#516B88]">{tr('Intentos (del más antiguo al reciente)', 'Attempts (oldest to newest)')}</p>
        </div>
      </div>
    </section>
  );
}

export default function ProgressPage() {
  const { licenseClass } = useAuth();
  const { lang, tr, trCategory, trLicense } = useLanguage();
  const [license, setLicense] = useState(licenseClass || 'Clase B');
  const [days, setDays] = useState(0);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const { startingExpress, quickError, handleStartTopic, handleStartMistakes } = useQuickExam(license === 'all' ? licenseClass : license);

  useEffect(() => {
    const controller = new AbortController();
    setStats(null);
    setError('');
    const params = new URLSearchParams({ days: String(days), license_class: license });
    apiFetch(`/users/me/stats/avanzadas?${params}`, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setStats(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [days, license, retry]);

  const s = stats?.summary;
  const categories = stats?.categorias || [];
  const worst = categories[0];
  const best = categories.at(-1);
  const distinct = categories.length > 1 && worst.correctas / worst.total < best.correctas / best.total;

  return (
    <div className="mx-auto max-w-6xl space-y-5 py-6 sm:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3"><BarChart3 size={28} className="text-[#2457D6]"/><h1 className="text-3xl font-bold text-[#173B63]">{tr('Mi progreso', 'My progress')}</h1></div>
          <p className="mt-2 text-sm text-[#516B88]">{tr('Descubre qué dominas y qué necesitas reforzar.', 'See what you know and what needs more practice.')}</p>
        </div>
        <Link to="/historial" className="inline-flex items-center gap-2 rounded-xl border border-[#C7D8FA] bg-white px-4 py-2 text-sm font-bold text-[#2457D6]">{tr('Historial', 'History')} <ArrowUpRight size={16}/></Link>
      </header>
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#DDE7F2] bg-white p-4">
        <label className="flex flex-col gap-1 text-xs font-bold text-[#516B88]">{tr('Licencia', 'License')}
          <select value={license} onChange={e => setLicense(e.target.value)} className="rounded-xl border border-[#C7D8FA] bg-white px-3 py-2 text-sm">
            <option value="all">{tr('Ambas licencias', 'Both classes')}</option>
            {['Clase B', 'Clase C'].map(c => <option key={c} value={c}>{trLicense(c)}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-1 rounded-xl bg-[#F4F7FB] p-1" aria-label={tr('Período', 'Period')}>
          {[[7, tr('7 días', '7 days')], [30, tr('30 días', '30 days')], [0, tr('Todo', 'All time')]].map(([value, label]) =>
            <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${days === value ? 'bg-[#2457D6] text-white' : 'text-[#516B88]'}`}>{label}</button>)}
        </div>
      </div>
      {error ? <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-600">{error} <button onClick={() => setRetry(n => n + 1)} className="font-bold underline">{tr('Reintentar', 'Retry')}</button></div> :
        !s ? <p role="status" className={panel}>{tr('Cargando estadísticas…', 'Loading statistics…')}</p> :
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric icon={ClipboardList} label={tr('Intentos completados', 'Completed attempts')} value={s.total_tests} detail={tr('Exámenes y prácticas', 'Exams and practice')}/>
            <Metric icon={CheckCircle2} label={tr('Tasa de aprobación', 'Pass rate')} value={s.total_tests ? `${s.tasa_aprobacion}%` : '—'} detail={`${s.aprobados} ${tr('aprobados', 'passed')} · ${s.reprobados} ${tr('reprobados', 'failed')}`}/>
            <Metric icon={Target} label={tr('Puntaje promedio', 'Average score')} value={s.total_tests ? `${s.promedio_puntaje}%` : '—'} detail={s.cambio_promedio === null ? null : `${s.cambio_promedio > 0 ? '+' : ''}${s.cambio_promedio} pp · ${tr('período anterior', 'previous period')}`}/>
            <Metric icon={Trophy} label={tr('Mejor puntaje', 'Best score')} value={s.mejor_puntaje === null ? '—' : `${s.mejor_puntaje}%`}/>
            <Metric icon={BookOpen} label={tr('Preguntas evaluadas', 'Questions graded')} value={s.total_preguntas} detail={tr('Incluye preguntas sin responder', 'Includes unanswered questions')}/>
            <Metric icon={CheckCircle2} label={tr('Respuestas correctas', 'Correct answers')} value={s.correctas} detail={s.total_preguntas ? `${s.precision}% ${tr('de aciertos', 'accuracy')}` : null}/>
            <Metric icon={XCircle} label={tr('Incorrectas o sin responder', 'Wrong or unanswered')} value={s.incorrectas}/>
            <Metric icon={Flame} label={tr('Racha de aprobados', 'Pass streak')} value={s.racha_aprobados} detail={tr('Intentos consecutivos', 'Consecutive attempts')}/>
          </div>
          {!s.total_tests && <section className={panel + ' text-center'}><BookOpen size={32} className="mx-auto text-[#2457D6]"/><h2 className="mt-3 font-bold">{tr('No hay intentos en este período', 'No attempts in this period')}</h2><p className="mt-1 text-sm text-[#516B88]">{tr('Cambia los filtros o completa una práctica para ver tus estadísticas.', 'Change the filters or finish a practice session to see your stats.')}</p><Link to="/estudio" className={button + ' mt-4'}>{tr('Empezar a practicar', 'Start practicing')}</Link></section>}
          {categories.length > 0 && <section className={panel}>
            <h2 className="font-bold text-[#173B63]">{tr('Rendimiento por materia', 'Performance by subject')}</h2>
            {distinct ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[{ item: best, title: tr('Mejor categoría', 'Strongest subject'), Icon: Trophy, style: 'bg-[#E7F8EF] text-[#148449]' }, { item: worst, title: tr('Categoría a reforzar', 'Subject to improve'), Icon: Target, style: 'bg-amber-50 text-amber-700' }].map(({ item, title, Icon, style }) =>
                <div key={title} className={`rounded-xl p-4 ${style}`}><div className="flex items-center gap-2 text-xs font-semibold"><Icon size={18}/>{title}</div><p className="mt-2 text-2xl font-bold">{item.porcentaje}%</p><p className="mt-1 text-sm font-semibold">{trCategory(item.categoria)}</p><p className="mt-1 text-xs">{item.correctas}/{item.total} {tr('correctas', 'correct')}</p></div>)}
            </div> : <p className="mt-3 text-sm text-[#516B88]">{tr('Aún no hay diferencias entre las materias evaluadas.', 'The practiced subjects do not differ in accuracy yet.')}</p>}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[...categories].reverse().map(c => <div key={c.categoria}>
                <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-[#516B88]"><span>{trCategory(c.categoria)}</span><span className="shrink-0">{c.porcentaje}%</span></div>
                <progress aria-label={trCategory(c.categoria)} value={c.porcentaje} max={100} className="vial-progress" />
                <p className="mt-1 text-xs text-[#516B88]">{c.correctas}/{c.total} {tr('correctas', 'correct')}</p>
              </div>)}
            </div>
          </section>}
          {s.total_tests > 0 && <PerformanceChart values={stats.evolucion} lang={lang} tr={tr}/>}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className={panel}>
              <h2 className="font-bold text-[#173B63]">{tr('Actividad de los últimos 7 días', 'Activity in the last 7 days')}</h2>
              <p className="mt-1 text-xs text-[#516B88]">{tr('Intentos completados por día (UTC)', 'Completed attempts per day (UTC)')}</p>
              <div className="mt-4 grid grid-cols-7 gap-2">{stats.actividad.map(day => {
                const date = new Date(day.fecha + 'T12:00:00Z');
                return <div key={day.fecha} className="text-center"><div className={`rounded-lg py-3 text-sm font-bold ${day.total ? 'bg-[#EAF1FF] text-[#2457D6]' : 'bg-[#F4F7FB] text-[#516B88]'}`}>{day.total}</div><p className="mt-1 text-[10px] text-[#516B88]">{date.toLocaleDateString(lang === 'en' ? 'en-US' : 'es-CL', { weekday: 'short', timeZone: 'UTC' })}</p></div>;
              })}</div>
            </section>
            <section className={panel}>
              <h2 className="font-bold text-[#173B63]">{tr('Distribución de resultados', 'Result breakdown')}</h2>
              {s.total_tests ? <><div className="mt-5 flex h-5 overflow-hidden rounded-full bg-[#F4F7FB]" aria-label={tr('Distribución de aprobados y reprobados', 'Passed and failed breakdown')}>
                <div className="bg-[#14966F]" style={{ width: `${s.aprobados / s.total_tests * 100}%` }}/>
                <div className="bg-red-500" style={{ width: `${s.reprobados / s.total_tests * 100}%` }}/>
              </div><div className="mt-3 flex flex-wrap justify-between gap-2 text-sm font-bold"><span className="text-[#148449]">{s.aprobados} {tr('aprobados', 'passed')}</span><span className="text-red-600">{s.reprobados} {tr('reprobados', 'failed')}</span></div></> : <p className="mt-4 text-sm text-[#516B88]">{tr('Sin resultados.', 'No results.')}</p>}
            </section>
          </div>
          {stats.sin_practicar.length > 0 && <section className={panel}>
            <h2 className="font-bold text-[#173B63]">{tr('Materias sin practicar en este período', 'Subjects not practiced in this period')}</h2>
            <div className="mt-3 flex flex-wrap gap-2">{stats.sin_practicar.map(c => <span key={c} className="rounded-lg bg-[#F4F7FB] px-2.5 py-1.5 text-xs text-[#516B88]">{trCategory(c)}</span>)}</div>
          </section>}
          <section className={panel}>
            <h2 className="font-bold text-[#173B63]">{tr('Siguiente paso', 'Next step')}</h2>
            {license === 'all' ? <p className="mt-2 text-sm text-[#516B88]">{tr('Selecciona una licencia para iniciar una práctica personalizada.', 'Select one license class to start personalized practice.')}</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {worst && worst.porcentaje < 100 && <div className="space-y-2 rounded-xl border border-[#DDE7F2] p-4"><p className="font-bold text-[#173B63]">{tr('Refuerza tu materia con más errores', 'Review your weakest subject')}</p><p className="text-sm text-[#516B88]">{trCategory(worst.categoria)} · {worst.porcentaje}%</p><button type="button" disabled={startingExpress} onClick={() => handleStartTopic(worst.categoria)} className={button}>{tr('Practicar materia', 'Practice subject')}</button></div>}
              <div className="space-y-2 rounded-xl border border-[#DDE7F2] p-4"><p className="font-bold text-[#173B63]">{tr('Repasa tus errores', 'Review your mistakes')}</p><p className="text-sm text-[#516B88]">{stats.mistakes_to_review} {tr('preguntas pendientes según tu última respuesta (todo el historial).', 'pending questions based on your last answer (all time).')}</p><button type="button" disabled={startingExpress || !stats.mistakes_to_review} onClick={handleStartMistakes} className={button}>{tr('Practicar errores', 'Practice mistakes')}</button></div>
            </div>}
            {quickError && <p role="alert" className="mt-3 text-sm text-red-600">{quickError}</p>}
          </section>
          {stats.errores_frecuentes.length > 0 && <section className={panel}>
            <h2 className="font-bold text-[#173B63]">{tr('Preguntas con más errores', 'Most missed questions')}</h2>
            <div className="mt-3 divide-y divide-slate-100">{stats.errores_frecuentes.map(q => <div key={q.question_id} className="flex items-start gap-3 py-3"><span className="shrink-0 rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-red-600">{q.errores}×</span><div className="min-w-0"><p className="text-xs text-[#516B88]">Ref. {q.nro}</p><p className="text-sm text-[#173B63]">{lang === 'en' ? q.texto_en || q.texto : q.texto}</p></div></div>)}</div>
          </section>}
        </>}
    </div>
  );
}
