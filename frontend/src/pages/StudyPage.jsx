import { BookOpen, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { QUESTION_CATEGORIES } from '../data/questionCategories';
import LicenseClassSelector from '../components/common/LicenseClassSelector';
import useQuickExam from '../hooks/useQuickExam';

export default function StudyPage() {
  const { licenseClass, setLicenseClass } = useAuth();
  const { tr } = useLanguage();
  const { startingExpress, quickError, handleStartTopic } = useQuickExam(licenseClass);

  return (
    <div className="mx-auto max-w-[1000px] space-y-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#2457D6]">{tr('Modo estudio', 'Study mode')}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#173B63]">{tr('Estudia por temas', 'Study by topic')}</h1>
          <p className="mt-2 text-sm text-[#516B88]">{tr('Hasta 10 preguntas ilustradas por práctica, con corrección inmediata.', 'Up to 10 illustrated questions per practice session, with instant feedback.')}</p>
          <p className="mt-1 text-xs text-[#6C7B90]">{tr('Contenido de estudio en español.', 'Study content is in Spanish.')}</p>
        </div>
        <LicenseClassSelector value={licenseClass} onChange={setLicenseClass} />
      </header>
      {quickError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-600">{quickError}</p>}
      {startingExpress && <p role="status" className="text-sm text-[#516B88]">{tr('Preparando tus preguntas...', 'Preparing your questions...')}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {QUESTION_CATEGORIES.map((category, index) => (
          <button key={category.id} type="button" disabled={startingExpress} onClick={() => handleStartTopic(category.id)}
            className="flex min-h-36 flex-col justify-between gap-4 rounded-2xl border border-[#DDE7F2] bg-white p-5 text-left shadow-xs hover:border-[#2457D6] disabled:opacity-60">
            <span className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EAF1FF] text-[#2457D6]"><BookOpen size={20} /></span><span className="text-xs font-semibold text-[#6C7B90]">{String(index + 1).padStart(2, '0')}</span></span>
            <span className="flex items-center justify-between gap-2 text-sm font-bold text-[#173B63]">{tr(category.es, category.en)}<ChevronRight size={18} className="shrink-0" /></span>
          </button>
        ))}
      </div>
    </div>
  );
}
