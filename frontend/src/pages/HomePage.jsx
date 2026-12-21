import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, ChevronRight, ClipboardList, History, Route, Timer, Trophy, Target, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch } from '../api';
import useQuickExam from '../hooks/useQuickExam';
import LicenseClassSelector from '../components/common/LicenseClassSelector';

const panel = 'rounded-2xl border border-[#DDE7F2] bg-white p-6 shadow-xs';

export default function HomePage() {
  const { user, licenseClass, setLicenseClass } = useAuth();
  const { lang, tr, trCategory } = useLanguage();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const { startingExpress, quickError, handleStartExpress } = useQuickExam(licenseClass);

  useEffect(() => {
    let active = true;
    apiFetch('/users/me/stats/avanzadas')
      .then(data => { if (active) setStats(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  const summary = stats?.summary;
  const hasResults = (summary?.total_tests ?? 0) > 0;
  const weekday = new Intl.DateTimeFormat(lang === 'es' ? 'es-CL' : 'en-US', { weekday: 'long' }).format(new Date());

  return (
    <div className="mx-auto max-w-[1000px] space-y-6 py-8 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#516B88]">{weekday} · {tr('Tu aprendizaje', 'Your learning')}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#173B63] sm:text-4xl">{tr('Hola', 'Hello')}, {user.username}</h1>
          <p className="mt-2 text-sm text-[#516B88]">{tr('Un paso más hacia tu licencia.', 'One step closer to your license.')}</p>
        </div>
        <LicenseClassSelector value={licenseClass} onChange={setLicenseClass} />
      </header>

      <section aria-label={tr('Tu progreso', 'Your progress')} className="grid gap-4 sm:grid-cols-2">
        <article className={panel}>
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Trophy size={23} /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#516B88]">{tr('Ensayos completados', 'Completed exams')}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#173B63]">{summary?.total_tests ?? '—'}</p>
              <p className="mt-2 text-xs text-[#6C7B90]">{summary ? tr(`${summary.aprobados} aprobados · ambas licencias`, `${summary.aprobados} passed · both licenses`) : tr('Tu actividad de estudio', 'Your study activity')}</p>
            </div>
          </div>
        </article>
        <article className={panel}>
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EAF1FF] text-[#2457D6]"><Target size={23} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#516B88]">{tr('Puntaje promedio', 'Average score')}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#173B63]">{hasResults ? `${summary.promedio_puntaje}%` : '—'}</p>
              <progress aria-label={tr('Puntaje promedio', 'Average score')} className="vial-progress mt-3" max={100} value={summary?.promedio_puntaje ?? 0} />
              <p className="mt-2 text-xs text-[#6C7B90]">{hasResults ? tr('Basado en tus resultados guardados', 'Based on your saved results') : tr('Completa un ensayo para ver tu avance', 'Complete an exam to see your progress')}</p>
            </div>
          </div>
        </article>
      </section>

      {error ? <p role="alert" className="text-sm text-red-600">{tr('No se pudo consultar tu progreso.', 'Unable to load your progress.')} {error}</p> :
        !summary ? <p role="status" className="text-sm text-[#6C7B90]">{tr('Consultando tu progreso...', 'Loading your progress...')}</p> :
        <p className="flex items-start gap-2 text-sm text-[#516B88]"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />{summary.peor_categoria ? tr(`Tema para reforzar: ${trCategory(summary.peor_categoria)}`, `Topic to review: ${trCategory(summary.peor_categoria)}`) : tr('Comienza tu preparación con un ensayo o una práctica por tema.', 'Start your preparation with an exam or topic practice.')}</p>}

      <section className={panel + ' sm:p-7'}>
        <div className="flex items-center gap-3 text-sm text-[#516B88]">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E7F8EF] text-[#148449]"><Timer size={23} /></span>
          {tr('Simulador de examen', 'Exam simulator')}
        </div>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-[#173B63]">{hasResults ? tr('Continúa tu preparación', 'Continue your preparation') : tr('Prepara tu examen', 'Prepare for your exam')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#516B88]">{tr('Practica a tu ritmo con preguntas ilustradas y revisa tus resultados.', 'Practice at your own pace with illustrated questions and review your results.')}</p>
        <Link to="/examenes" className="vial-primary mt-6 flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold">
          {hasResults ? tr('Continuar práctica', 'Continue practice') : tr('Comenzar práctica', 'Start practice')} <ChevronRight size={20} />
        </Link>
        <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
          <Link to="/estudio" className="flex items-center gap-3 rounded-xl p-2 hover:bg-[#F4F7FB]">
            <ClipboardList size={22} className="shrink-0 text-[#2457D6]" />
            <span className="flex-1"><strong className="block text-sm text-[#173B63]">{tr('Exámenes por tema', 'Topic practice')}</strong><small className="text-xs text-[#6C7B90]">{tr('Elige una materia específica', 'Choose a specific subject')}</small></span><ChevronRight size={18} />
          </Link>
          <button type="button" onClick={handleStartExpress} disabled={startingExpress} className="flex items-center gap-3 rounded-xl p-2 text-left hover:bg-[#F4F7FB] disabled:opacity-50">
            <Zap size={22} className="shrink-0 text-amber-700" />
            <span className="flex-1"><strong className="block text-sm text-[#173B63]">{startingExpress ? tr('Generando...', 'Generating...') : tr('Ensayo Express', 'Express exam')}</strong><small className="text-xs text-[#6C7B90]">{tr('10 preguntas aleatorias', '10 random questions')}</small></span><ChevronRight size={18} />
          </button>
        </div>
        {quickError && <p role="alert" className="mt-3 text-sm text-red-600">{quickError}</p>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <section className="vial-study-feature relative isolate overflow-hidden rounded-3xl p-7 text-white sm:p-9">
          <div className="relative z-10 max-w-[280px]">
            <span className="inline-flex items-center gap-2 text-sm text-blue-100"><BookOpen size={18} />{tr('Modo estudio', 'Study mode')}</span>
            <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{tr('Estudia por temas', 'Study by topic')}</h2>
            <p className="mt-3 text-sm leading-relaxed text-blue-100">{tr('Explora las nueve materias, comprueba cada respuesta y aprende de tus errores.', 'Explore nine subjects, check each answer and learn from your mistakes.')}</p>
            <Link to="/estudio" className="mt-6 inline-flex items-center gap-6 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#2457D6]">{tr('Abrir estudio', 'Open study')}<ArrowUpRight size={18} /></Link>
          </div>
          <svg aria-hidden="true" className="pointer-events-none absolute -bottom-8 -right-5 w-2/5 opacity-70" viewBox="0 0 240 220" fill="none">
            <path d="M40 225V175Q40 145 75 145H175Q210 145 210 105T175 65H130Q100 65 100 35H195" stroke="#818cf8" strokeWidth="42" strokeLinecap="round" />
            <path d="M40 225V175Q40 145 75 145H175Q210 145 210 105T175 65H130Q100 65 100 35H195" stroke="#fff" strokeWidth="2" strokeDasharray="6 9" />
            <circle cx="195" cy="35" r="15" fill="#fde68a" /><path d="m188 35 5 5 9-10" stroke="#173B63" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-bold text-[#173B63]">{tr('Explora más', 'Explore more')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[
              { to: '/historial', Icon: History, title: tr('Historial de exámenes', 'Exam history'), copy: tr('Revisa tus resultados.', 'Review your results.') },
              { to: '/glosario', Icon: Route, title: tr('Glosario vial', 'Driving glossary'), copy: tr('Consulta conceptos del tránsito.', 'Look up traffic concepts.') },
            ].map(({ to, Icon, title, copy }) => (
              <Link key={to} to={to} className="rounded-2xl border border-[#DDE7F2] bg-white p-5 shadow-xs hover:border-[#2457D6]">
                <div className="flex items-center justify-between gap-2"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EAF1FF] text-[#2457D6]"><Icon size={21} /></span><ArrowUpRight size={18} className="text-[#516B88]" /></div>
                <h3 className="mt-4 text-sm font-bold text-[#173B63]">{title}</h3><p className="mt-2 text-xs leading-relaxed text-[#516B88]">{copy}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
      {hasResults && stats.categorias?.length > 0 && (
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#173B63]">{tr('Progreso por materia', 'Progress by subject')}</h2>
            <Link to="/progreso" className="inline-flex items-center gap-1 text-sm font-bold text-[#2457D6]">{tr('Ver estadísticas', 'View statistics')}<ArrowUpRight size={16}/></Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {stats.categorias.map(cat => (
              <div key={cat.categoria}>
                <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-[#516B88]"><span>{trCategory(cat.categoria)}</span><span>{cat.porcentaje}%</span></div>
                <progress aria-label={trCategory(cat.categoria)} className="vial-progress" max={100} value={cat.porcentaje} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
