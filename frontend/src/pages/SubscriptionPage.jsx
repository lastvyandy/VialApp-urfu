import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, CheckCircle2, ShieldCheck, Zap, CreditCard, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch } from '../api';

const plans = [
  { id: 'daily', days: 1, price: 1000, es: 'Plan diario', en: 'Daily pass', Icon: Zap },
  { id: 'biweekly', days: 15, price: 5990, es: 'Plan quincenal', en: '15-day plan', Icon: ShieldCheck },
  { id: 'monthly', days: 30, price: 9990, es: 'Plan mensual', en: 'Monthly plan', Icon: Crown },
];

export default function SubscriptionPage() {
  const { user, refreshUser } = useAuth();
  const { lang, tr } = useLanguage();
  const [selectedId, setSelectedId] = useState('biweekly');
  const [outcome, setOutcome] = useState('approved');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const pending = useRef(false);
  const selected = plans.find(plan => plan.id === selectedId);
  const money = amount => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);

  async function submit(e) {
    e.preventDefault();
    if (pending.current || receipt) return;
    pending.current = true;
    setProcessing(true);
    setError('');
    try {
      const result = await apiFetch('/users/me/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan_type: selectedId, outcome }),
      });
      setReceipt(result);
      await refreshUser();
    } catch (err) {
      setError(err.status === 402 ? tr('Pago de prueba rechazado. Puedes intentarlo nuevamente.', 'Test payment declined. You can try again.') : err.message);
    } finally {
      pending.current = false;
      setProcessing(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1000px] space-y-7 py-8 sm:py-10">
      <header>
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700"><Crown size={16} /> Premium</span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#173B63]">{tr('Prepárate a tu ritmo', 'Prepare at your own pace')}</h1>
        <p className="mt-2 text-sm text-[#516B88]">{tr('Acceso completo a los ensayos de las clases B y C.', 'Full access to Class B and C practice exams.')}</p>
        {user.is_admin && <p className="mt-3 text-sm font-semibold text-[#2457D6]">{tr('Como administrador ya tienes acceso a todos los exámenes.', 'As an administrator, you already have access to every exam.')}</p>}
        {user.is_premium && <p className="mt-3 text-sm font-semibold text-[#148449]">{tr('Tu acceso Premium está activo.', 'Your Premium access is active.')}</p>}
      </header>

      <div className="grid gap-4 sm:grid-cols-3" role="group" aria-label={tr('Selecciona un plan', 'Select a plan')}>
        {plans.map(({ id, days, price, es, en, Icon }) => (
          <button key={id} type="button" disabled={processing || !!receipt} aria-pressed={id === selectedId} onClick={() => setSelectedId(id)}
            className={`flex flex-col items-start gap-3 rounded-2xl border bg-white p-6 text-left shadow-xs disabled:opacity-70 ${id === selectedId ? 'border-[#2457D6] ring-2 ring-[#2457D6]' : 'border-[#DDE7F2] hover:border-[#2457D6]'}`}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EAF1FF] text-[#2457D6]"><Icon size={21} /></span>
            <strong className="text-[#173B63]">{tr(es, en)}</strong>
            <span className="text-3xl font-bold text-[#173B63]">{money(price)} <small className="text-xs font-medium text-[#6C7B90]">CLP</small></span>
            <span className="text-sm text-[#516B88]">{days} {tr(days === 1 ? 'día' : 'días', days === 1 ? 'day' : 'days')}</span>
            <span className="flex items-center gap-2 text-xs text-[#516B88]"><CheckCircle2 size={16} className="text-[#148449]" />{tr('Todas las materias y ensayos', 'All subjects and exams')}</span>
            <span className="text-xs font-bold text-[#2457D6]">{id === selectedId ? tr('Seleccionado', 'Selected') : tr('Seleccionar', 'Select')}</span>
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-[#DDE7F2] bg-white p-6 sm:p-8">
        {receipt ? (
          <div role="status" className="space-y-4">
            <CheckCircle2 size={36} className="text-[#148449]" />
            <h2 className="text-xl font-bold text-[#173B63]">{tr('Pago de prueba aprobado', 'Test payment approved')}</h2>
            <p className="text-sm text-[#516B88]">{tr('Premium está activo. No se realizó ningún cobro.', 'Premium is active. No charge was made.')}</p>
            {receipt.premium_until && <p className="text-sm text-[#516B88]">{tr('Válido hasta', 'Valid until')}: {new Date(receipt.premium_until).toLocaleDateString(lang === 'es' ? 'es-CL' : 'en-US', { dateStyle: 'long' })}</p>}
            <Link to="/examenes" className="vial-primary inline-flex rounded-xl px-5 py-3 text-sm font-bold">{tr('Ir a mis exámenes', 'Go to my exams')}</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div className="flex items-center gap-3"><CreditCard size={22} className="text-[#2457D6]" /><h2 className="text-xl font-bold text-[#173B63]">{tr('Confirmar suscripción', 'Confirm subscription')}</h2></div>
            <p className="rounded-xl bg-[#F4F7FB] p-4 text-sm text-[#516B88]">{tr('Pago simulado: no se realiza ningún cobro ni se solicitan datos bancarios.', 'Simulated payment: no charge is made and no bank details are requested.')}</p>
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 text-sm text-[#173B63]"><span>{tr(selected.es, selected.en)}</span><strong>{money(selected.price)} CLP</strong></div>
            <fieldset disabled={processing} className="space-y-2 text-sm text-[#516B88]">
              <legend className="mb-2 font-semibold text-[#173B63]">{tr('Resultado de prueba', 'Test outcome')}</legend>
              <label className="flex items-center gap-2"><input type="radio" name="outcome" value="approved" checked={outcome === 'approved'} onChange={() => setOutcome('approved')} />{tr('Aprobado', 'Approved')}</label>
              <label className="flex items-center gap-2"><input type="radio" name="outcome" value="declined" checked={outcome === 'declined'} onChange={() => setOutcome('declined')} />{tr('Rechazado', 'Declined')}</label>
            </fieldset>
            {error && <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-600"><XCircle size={18} className="shrink-0" />{error}</p>}
            <button type="submit" disabled={processing} className="vial-primary w-full rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-50">{processing ? tr('Procesando...', 'Processing...') : tr('Realizar pago de prueba', 'Make test payment')}</button>
          </form>
        )}
      </section>
    </div>
  );
}
