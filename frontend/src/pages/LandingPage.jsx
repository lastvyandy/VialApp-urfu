import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  BookOpen,
  BarChart3,
  Sparkles,
  ArrowRight,
  Award,
  Repeat,
  Car,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import QuestionImages from '../components/exams/QuestionImages';

export default function LandingPage() {
  const { tr } = useLanguage();

  return (
    <div className="mx-auto max-w-6xl space-y-14 pt-6 pb-12">
      {/* Hero Principal */}
      <section className="relative overflow-hidden rounded-3xl border border-[#C9D9FF] bg-gradient-to-br from-[#EAF1FF] via-white to-[#E7F8EF] p-8 sm:p-12 shadow-sm">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_0.9fr] lg:items-center">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2457D6]/10 px-3.5 py-1.5 text-xs font-black text-[#2457D6]">
              <Sparkles className="h-4 w-4" />
              {tr(
                'Preparación para licencias de conducir en Chile',
                'Driving license preparation in Chile'
              )}
            </span>

            <h1 className="text-3xl font-black tracking-tight text-[#173B63] sm:text-5xl leading-[1.12]">
              {tr(
                'Prepara tu examen de conducir con confianza.',
                'Prepare for your driving test with confidence.'
              )}
            </h1>

            <p className="max-w-xl text-sm sm:text-base leading-relaxed text-[#516B88]">
              {tr(
                'Practica para la licencia Clase B o C con preguntas ilustradas, simulacros cronometrados, explicaciones y refuerzo de errores.',
                'Prepare for a Class B or C license with illustrated questions, timed practice exams, explanations and mistake review.'
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#2457D6] px-6 py-3.5 text-sm font-black text-white shadow-md hover:bg-blue-700 transition"
              >
                <span>{tr('Comenzar Gratis Ahora', 'Start Free Now')}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#C7D8FA] bg-white px-6 py-3.5 text-sm font-black text-[#173B63] hover:bg-[#F4F7FF] transition"
              >
                <span>{tr('Ya tengo cuenta', 'I already have an account')}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-bold text-[#516B88]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#14966F]" />
                {tr('Simulacros de 35 preguntas', '35-question mock exams')}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#14966F]" />
                {tr('Clases B (Autos) y C (Motos)', 'Class B (Cars) & C (Motorcycles)')}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#14966F]" />
                {tr('Explicaciones pedagógicas', 'Detailed explanations')}
              </span>
            </div>
          </div>

          {/* Tarjeta Visual Derecha */}
          <div className="rounded-3xl border border-[#D7E4F6] bg-white p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#2457D6]">
                  <Car className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-black text-[#173B63]">
                    {tr('Práctica de conducción', 'Driving practice')}
                  </p>
                  <p className="text-[10px] font-semibold text-[#6C7B90]">
                    {tr('Licencia Clase B • Mixto', 'Class B License • Mixed')}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF1FF] px-2.5 py-1 text-xs font-black text-[#2457D6]">
                <Clock className="h-3.5 w-3.5" />
                45:00
              </span>
            </div>

            <div className="rounded-2xl bg-[#F4F7FB] p-4 space-y-2.5">
              <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#647084]">
                {tr('Ejemplo del banco de preguntas', 'Question bank preview')}
              </span>
              <p className="text-sm font-black text-[#172033]">
                {tr('¿Cuáles de las siguientes condiciones o conductas aumentan el consumo de combustible y la contaminación?', 'Which of these conditions or behaviors increases fuel consumption and pollution?')}
              </p>
              <QuestionImages number={10} />
              <div className="space-y-1.5 pt-1">
                {[
                  tr('A) Salir en la marcha adecuada y acelerar suavemente', 'A) Start in the correct gear and accelerate smoothly'),
                  tr('B) Llenar el tanque de combustible', 'B) Fill the fuel tank'),
                  tr('C) Un mantenimiento deficiente del vehículo (lubricación inadecuada, filtros sucios, neumáticos desinflados)', 'C) Poor vehicle maintenance (inadequate lubrication, dirty filters, underinflated tires)'),
                ].map((answer) => (
                  <div key={answer} className="rounded-xl border border-[#D8E1EF] bg-white px-3 py-2 text-xs text-[#516B88]">{answer}</div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="rounded-xl bg-[#F4F7FB] p-2.5">
                <p className="text-base font-black text-[#2457D6]">1,295</p>
                <p className="text-[10px] font-bold text-[#647084]">
                  {tr('Preguntas', 'Questions')}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F7FB] p-2.5">
                <p className="text-base font-black text-[#14966F]">9</p>
                <p className="text-[10px] font-bold text-[#647084]">
                  {tr('Categorías', 'Categories')}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F7FB] p-2.5">
                <p className="text-base font-black text-[#173B63]">B / C</p>
                <p className="text-[10px] font-bold text-[#647084]">
                  {tr('Licencias', 'Licenses')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Pilares */}
      <section className="space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-black text-[#173B63] sm:text-3xl">
            {tr(
              'Herramientas para preparar tu licencia',
              'Tools to prepare for your driving test'
            )}
          </h2>
          <p className="mx-auto max-w-2xl text-xs sm:text-sm text-[#6C7B90]">
            {tr(
              'Herramientas de estudio para practicar y evaluar tu progreso antes del examen de conducir.',
              'Study tools to practice and track your progress before the driving test.'
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#DDE7F2] bg-white p-5 shadow-xs space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#2457D6]">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-black text-[#173B63]">
              {tr('Simulacro cronometrado', 'Timed exam practice')}
            </h3>
            <p className="text-xs leading-relaxed text-[#6C7B90]">
              {tr(
                'Simulacros generales de 35 preguntas y prácticas por materia de 10, con temporizador y envío automático.',
                '35-question general exams and 10-question topic practice, with a timer and automatic submission.'
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DDE7F2] bg-white p-5 shadow-xs space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F8EF] text-[#148449]">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-black text-[#173B63]">
              {tr('Modo Estudio Guiado', 'Guided Study Mode')}
            </h3>
            <p className="text-xs leading-relaxed text-[#6C7B90]">
              {tr(
                'Comprueba cada respuesta al instante y lee la explicación de cada respuesta.',
                'Check each answer instantly and read an explanation of each answer.'
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DDE7F2] bg-white p-5 shadow-xs space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Repeat className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-black text-[#173B63]">
              {tr('Práctica de Errores', 'Smart Error Practice')}
            </h3>
            <p className="text-xs leading-relaxed text-[#6C7B90]">
              {tr(
                'Al terminar un ensayo, filtra y repite únicamente las preguntas en que fallaste hasta dominarlas.',
                'After finishing a test, isolate and retry only the questions you missed until you master them.'
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DDE7F2] bg-white p-5 shadow-xs space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-black text-[#173B63]">
              {tr('Analítica por Categoría', 'Category Analytics')}
            </h3>
            <p className="text-xs leading-relaxed text-[#6C7B90]">
              {tr(
                'Detecta automáticamente tu materia más débil (Mecánica, Normas o Convivencia Vial).',
                'Automatically detects your weakest subject (Mechanics, Traffic Rules, or Road Coexistence).'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Banner CTA Final */}
      <section className="rounded-3xl bg-[#173B63] p-8 text-center text-white space-y-4">
        <Award className="mx-auto h-10 w-10 text-amber-400" />
        <h2 className="text-2xl font-black">
          {tr(
            '¿Listo para poner a prueba tus conocimientos?',
            'Ready to put your driving knowledge to the test?'
          )}
        </h2>
        <p className="mx-auto max-w-lg text-xs sm:text-sm text-blue-100">
          {tr(
            'Crea tu cuenta gratuita y comienza a preparar tu examen de conducir.',
            'Create a free account and start preparing for your driving test.'
          )}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/register"
            className="rounded-xl bg-[#22B968] px-6 py-3 text-xs font-black text-white hover:bg-[#148449] transition"
          >
            {tr('Registrarme Gratis', 'Sign Up Free')}
          </Link>
          <Link
            to="/login"
            className="rounded-xl bg-white/10 px-6 py-3 text-xs font-black text-white hover:bg-white/20 transition"
          >
            {tr('Iniciar sesión', 'Sign in')}
          </Link>
        </div>
      </section>
    </div>
  );
}
