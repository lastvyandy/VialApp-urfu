import { Link } from 'react-router-dom';
import { Crown, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function SubscriptionPage() {
  const { user } = useAuth();
  const { tr } = useLanguage();

  const plans = [
    { days: 1, name: tr('Pase diario', 'Daily pass') },
    { days: 15, name: tr('Plan quincenal', '15-day plan') },
    { days: 30, name: tr('Plan mensual', 'Monthly plan') },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 pt-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <Crown className="h-6 w-6 text-amber-500" />
          <h1 className="text-2xl font-black text-[#173B63]">{tr('Planes Premium', 'Premium plans')}</h1>
        </div>
        <p className="text-sm text-[#516B88]">
          {tr('Elige el tiempo de acceso que necesitas para preparar tu examen.', 'Choose the access period that suits your exam preparation.')}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.days} className="rounded-2xl border border-[#DDE7F2] bg-white p-6 shadow-xs">
            <h2 className="font-bold text-[#173B63]">{plan.name}</h2>
            <p className="mt-3 text-3xl font-black text-[#2457D6]">{plan.days} <span className="text-sm">{tr('día(s)', 'day(s)')}</span></p>
            <div className="mt-5 flex items-start gap-2 border-t border-slate-100 pt-4 text-sm text-[#516B88]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14966F]" />
              {tr('Acceso a los ensayos Premium de clase B y C.', 'Access to Class B and C Premium mock exams.')}
            </div>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-[#D7E4F6] bg-white p-6">
        <h2 className="font-bold text-[#173B63]">{tr('Estado de tu cuenta', 'Your account status')}</h2>
        <p className="mt-2 text-sm text-[#516B88]">
          {user?.is_premium
            ? tr('Tu acceso Premium está activo.', 'Your Premium access is active.')
            : tr('El acceso Premium se habilita mediante un administrador.', 'Premium access is granted by an administrator.')}
        </p>
        <p className="mt-2 text-sm text-[#516B88]">
          {tr('El pago en línea no está disponible. No se solicitan datos bancarios en esta aplicación.', 'Online payment is not available. This application does not request banking details.')}
        </p>
        <Link to="/examenes" className="mt-5 inline-flex rounded-xl bg-[#2457D6] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
          {tr('Ver exámenes', 'View exams')}
        </Link>
      </section>
    </div>
  );
}
