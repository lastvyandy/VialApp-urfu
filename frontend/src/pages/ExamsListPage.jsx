import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, ChevronLeft, ChevronRight, ClipboardList, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getExams } from '../services/examService';
import useQuickExam from '../hooks/useQuickExam';
import ExamCard from '../components/exams/ExamCard';
import LicenseClassSelector from '../components/common/LicenseClassSelector';
import { QUESTION_CATEGORIES } from '../data/questionCategories';

const GROUPS = [
  { id: 'Mixto', es: 'Simulacros generales', en: 'General exams' },
  ...QUESTION_CATEGORIES,
  { id: 'Express (10 Preguntas)', es: 'Prácticas rápidas', en: 'Quick practice' },
];
const PAGE_SIZE = 12;

function examGroup(exam) {
  return exam.nombre.startsWith('Práctica - ') ? 'Express (10 Preguntas)' : exam.categoria;
}

export default function ExamsListPage() {
  const { licenseClass, setLicenseClass } = useAuth();
  const { tr } = useLanguage();
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Mixto');
  const [filterStatus, setFilterStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const { startingExpress, quickError, handleStartExpress } = useQuickExam(licenseClass);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setExams([]);
    getExams(licenseClass)
      .then(data => { if (active) setExams(data); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [licenseClass, retry]);

  const groups = useMemo(() => GROUPS.map(group => {
    const items = exams.filter(exam => examGroup(exam) === group.id);
    return { ...group, total: items.length, completed: items.filter(exam => exam.completado).length };
  }).filter(group => group.id !== 'Express (10 Preguntas)' || group.total > 0), [exams]);

  const group = groups.find(item => item.id === selectedCategory) ?? groups[0];

  const filtered = useMemo(() => exams.filter(exam =>
    examGroup(exam) === group.id &&
    (filterStatus === 'all' || (filterStatus === 'completed' ? exam.completado : !exam.completado))
  ), [exams, group.id, filterStatus]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const completed = exams.filter(exam => exam.completado).length;

  function chooseCategory(category) {
    setSelectedCategory(category);
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#2457D6]">{tr('Tu preparación', 'Your preparation')}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#173B63]">{tr('Exámenes de conducción', 'Driving practice exams')}</h1>
          <p className="mt-2 text-sm text-[#516B88]">{tr('Elige una materia y avanza a tu ritmo.', 'Choose a subject and practice at your own pace.')}</p>
        </div>
        <LicenseClassSelector value={licenseClass} onChange={value => { chooseCategory('Mixto'); setLicenseClass(value); }} />
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DDE7F2] bg-white p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#EAF1FF] text-[#2457D6]"><ClipboardList size={23} /></span>
          <div>
            <p className="text-sm font-bold text-[#173B63]">{loading ? tr('Cargando catálogo...', 'Loading catalog...') : tr(`${completed} de ${exams.length} ensayos completados`, `${completed} of ${exams.length} exams completed`)}</p>
            <p className="mt-1 text-xs text-[#6C7B90]">{tr('Simulacros generales y por materia', 'General and topic-based exams')}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/estudio" className="inline-flex items-center gap-2 rounded-xl border border-[#DDE7F2] px-4 py-3 text-sm font-semibold text-[#2457D6]"><BookOpen size={17} />{tr('Estudiar', 'Study')}</Link>
          <button type="button" onClick={handleStartExpress} disabled={startingExpress} className="vial-primary inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50"><Sparkles size={17} />{startingExpress ? tr('Generando...', 'Generating...') : tr('Ensayo Express', 'Express exam')}</button>
        </div>
      </section>
      {quickError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{quickError}</p>}

      {loading ? <p role="status" className="rounded-2xl bg-white p-8 text-center text-sm text-[#516B88]">{tr('Cargando exámenes...', 'Loading exams...')}</p> :
        error ? <div role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-600"><p>{error}</p><button type="button" onClick={() => setRetry(n => n + 1)} className="mt-3 font-bold underline">{tr('Reintentar', 'Retry')}</button></div> :
        <>
          <section aria-label={tr('Categorías', 'Categories')} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(item => (
              <button key={item.id} type="button" aria-pressed={item.id === group.id} onClick={() => chooseCategory(item.id)}
                className={`rounded-xl border bg-white p-4 text-left transition hover:border-[#2457D6] ${item.id === group.id ? 'border-[#2457D6] ring-2 ring-[#2457D6]' : 'border-[#DDE7F2]'}`}>
                <span className="flex items-start justify-between gap-3 text-sm font-semibold text-[#173B63]"><span>{tr(item.es, item.en)}</span><ChevronRight size={18} className="shrink-0 text-[#2457D6]" /></span>
                <span className="mt-2 block text-xs text-[#516B88]">{item.completed}/{item.total} {tr('completados', 'completed')}</span>
                <progress aria-label={tr(item.es, item.en)} className="vial-progress mt-3" max={Math.max(1, item.total)} value={item.completed} />
              </button>
            ))}
          </section>
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#173B63]">{tr(group.es, group.en)}</h2>
                <p className="mt-1 text-xs text-[#6C7B90]">{filtered.length} {tr('exámenes', 'exams')}</p>
              </div>
              <select aria-label={tr('Estado del examen', 'Exam status')} value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }} className="rounded-xl border border-[#DDE7F2] bg-white px-3 py-2 text-sm text-[#173B63]">
                <option value="all">{tr('Todos', 'All')}</option>
                <option value="completed">{tr('Completados', 'Completed')}</option>
                <option value="pending">{tr('Pendientes', 'Pending')}</option>
              </select>
            </div>
            {visible.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map(exam => <ExamCard key={exam.id} exam={exam} isLocked={!exam.can_access}
                  onStartExam={mode => navigate(`/test/${exam.id}?mode=${mode}`)} onUnlock={() => navigate('/planes')} />)}
              </div>
            ) : <p className="rounded-2xl border border-[#DDE7F2] bg-white p-8 text-center text-sm text-[#516B88]">{tr('No hay exámenes para estos filtros.', 'No exams match these filters.')}</p>}
            {pageCount > 1 && <nav aria-label={tr('Páginas de exámenes', 'Exam pages')} className="flex items-center justify-center gap-4">
              <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="vial-icon-button disabled:opacity-40" aria-label={tr('Página anterior', 'Previous page')}><ChevronLeft size={20} /></button>
              <span className="text-sm font-semibold text-[#516B88]">{currentPage} / {pageCount}</span>
              <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} className="vial-icon-button disabled:opacity-40" aria-label={tr('Página siguiente', 'Next page')}><ChevronRight size={20} /></button>
            </nav>}
          </section>
        </>}
    </div>
  );
}
