import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, CheckCircle2, ShieldCheck, Zap, CreditCard, XCircle, Wallet, ArrowRight, X } from 'lucide-react';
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
  const [method, setMethod] = useState('wallet');
  const dialog = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const pending = useRef(false);
  const selected = plans.find(plan => plan.id === selectedId);
  const money = amount => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);

  function openCheckout() {
    setError('');
    dialog.current?.showModal();
  }

  function chooseMethod(value) {
    setMethod(value);
    setError('');
  }

  async function submit(outcome) {
    if (pending.current || receipt) return;
    pending.current = true;
    setProcessing(true);
    setError('');
    try {
      const result = await apiFetch('/users/me/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan_type: selectedId, outcome }),
      });
      dialog.current?.close();
      setReceipt(result);
      await refreshUser();
    } catch (err) {
      setError(err.status === 402 ? tr('Pago de prueba rechazado. Puedes intentarlo nuevamente.', 'Test payment declined. You can try again.') : err.message);
    } finally {
      pending.current = false;
      setProcessing(false);
    }
  }

  if (!user.demo_checkout_enabled) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-10">
        <h1 className="text-3xl font-bold text-[#173B63]">Premium</h1>
        <p className="text-sm text-[#516B88]">
          {user.is_admin || user.is_premium
            ? tr('Ya tienes acceso completo a los exámenes.', 'You already have full access to all exams.')
            : tr('Los pagos simulados están deshabilitados en esta instalación. Contacta al administrador para obtener acceso Premium.', 'Simulated payments are disabled on this installation. Contact the administrator for Premium access.')}
        </p>
        <Link to="/examenes" className="vial-primary inline-flex rounded-xl px-5 py-3 text-sm font-bold">
          {tr('Ir a exámenes', 'Go to exams')}
        </Link>
      </div>
    );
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
          <button key={id} type="button" disabled={processing || !!receipt} aria-pressed={id === selectedId} onClick={() => { setSelectedId(id); setError(''); }}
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
            <div className="rounded-xl bg-[#F4F7FB] p-4 text-sm text-[#516B88]">
              <div className="flex justify-between gap-3"><span>{tr(selected.es, selected.en)}</span><strong>{money(selected.price)} CLP</strong></div>
              <div className="mt-3 flex justify-between gap-3"><span>{tr('Cobro real', 'Actual charge')}</span><strong>{money(0)} CLP</strong></div>
            </div>
            <Link to="/examenes" className="vial-primary inline-flex rounded-xl px-5 py-3 text-sm font-bold">{tr('Ir a mis exámenes', 'Go to my exams')}</Link>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#173B63]">{tr('Método de pago', 'Payment method')}</h2>
              <p className="text-sm text-[#516B88]">{tr('Selecciona cómo quieres activar tu plan.', 'Choose how to activate your plan.')}</p>
              <div role="group" aria-label={tr('Métodos de pago de prueba', 'Test payment methods')} className="space-y-3">
                <button type="button" disabled={processing} aria-pressed={method === 'wallet'} onClick={() => chooseMethod('wallet')} className={`vial-payment-option ${method === 'wallet' ? 'is-selected' : ''}`}>
                  <span className="vial-wallet-mark" aria-hidden="true"><span>G</span> Pay</span>
                  <span className="min-w-0 flex-1"><strong className="block">{tr('Google Pay de prueba', 'Google Pay simulation')}</strong><small className="mt-1 block text-[#516B88]">{tr('Billetera virtual ficticia', 'Simulated digital wallet')}</small></span>
                  <span className="vial-payment-radio" aria-hidden="true" />
                </button>
                <button type="button" disabled={processing} aria-pressed={method === 'card'} onClick={() => chooseMethod('card')} className={`vial-payment-option ${method === 'card' ? 'is-selected' : ''}`}>
                  <span className="grid h-11 w-16 shrink-0 place-items-center rounded-xl bg-[#EAF1FF] text-[#2457D6]"><CreditCard size={24} /></span>
                  <span className="min-w-0 flex-1"><strong className="block">{tr('Tarjeta de prueba', 'Test card')}</strong><small className="mt-1 block text-[#516B88]">{tr('Tarjeta virtual preconfigurada', 'Preset virtual card')}</small></span>
                  <span className="vial-payment-radio" aria-hidden="true" />
                </button>
              </div>
              <p className="flex items-start gap-2 rounded-xl bg-[#F4F7FB] p-3 text-xs leading-relaxed text-[#516B88]"><ShieldCheck className="mt-0.5 shrink-0 text-[#2457D6]" size={17} />{tr('Simulación local. No se conecta con Google Pay, no se solicitan datos bancarios y no se realiza ningún cobro.', 'Local simulation. No connection to Google Pay, no bank details are requested and no charge is made.')}</p>
            </div>
            <aside className="rounded-2xl border border-[#DDE7F2] bg-[#F4F7FB] p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#516B88]">{tr('Resumen de compra', 'Order summary')}</p>
              <h3 className="mt-3 text-lg font-bold text-[#173B63]">VialApp Premium</h3>
              <p className="mt-1 text-sm text-[#516B88]">{tr(selected.es, selected.en)} · {selected.days} {tr(selected.days === 1 ? 'día' : 'días', selected.days === 1 ? 'day' : 'days')}</p>
              <div className="my-5 border-t border-[#DDE7F2] pt-5">
                <p className="text-xs text-[#516B88]">{tr('Total simulado', 'Simulated total')}</p>
                <p className="mt-1 text-3xl font-bold text-[#173B63]">{money(selected.price)} <small className="text-xs font-medium">CLP</small></p>
              </div>
              <button type="button" disabled={processing} onClick={openCheckout} className={`vial-checkout-button ${method === 'wallet' ? 'vial-wallet-button' : 'vial-primary'}`}>
                {method === 'wallet' ? <Wallet size={19} /> : <CreditCard size={19} />}
                {tr('Continuar al pago', 'Continue to payment')} <ArrowRight size={17} />
              </button>
              <p className="mt-3 text-center text-xs text-[#516B88]">{tr('Sin cobros reales ni renovación automática.', 'No real charges or automatic renewal.')}</p>
            </aside>
          </div>
        )}
      </section>

      <dialog ref={dialog} className="vial-checkout-dialog" aria-labelledby="checkout-title" onCancel={e => { if (pending.current) e.preventDefault(); }}>
        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2457D6]">{tr('Pago simulado', 'Simulated payment')}</p>
              <h2 id="checkout-title" className="mt-2 text-xl font-bold text-[#173B63]">{method === 'wallet' ? 'Google Pay' : tr('Tarjeta virtual', 'Virtual card')}</h2>
            </div>
            <button type="button" disabled={processing} onClick={() => dialog.current?.close()} aria-label={tr('Cerrar', 'Close')} className="vial-icon-button disabled:opacity-40"><X size={20} /></button>
          </div>
          <div className="mt-5 rounded-xl border border-[#DDE7F2] p-4">
            <div className="flex items-center justify-between gap-4">
              <div><p className="font-semibold text-[#173B63]">VialApp Premium</p><p className="mt-1 text-xs text-[#516B88]">{tr(selected.es, selected.en)}</p></div>
              <strong className="text-xl text-[#173B63]">{money(selected.price)} <small className="text-xs">CLP</small></strong>
            </div>
          </div>
          <div className="vial-test-card mt-4">
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-widest">{tr('Tarjeta ficticia', 'Test card')}</span><CreditCard size={24} /></div>
            <div className="mt-6 text-lg tracking-[0.16em]">•••• •••• •••• {method === 'wallet' ? '4242' : '0007'}</div>
            <div className="mt-5 flex items-center justify-between gap-2 text-xs"><span>{method === 'wallet' ? tr('Billetera de prueba', 'Test wallet') : tr('Tarjeta de prueba', 'Test card')}</span><span>VialApp</span></div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#516B88]">{tr('Esta operación solo activa el acceso Premium en VialApp. No utiliza una cuenta ni una tarjeta real.', 'This operation only activates Premium in VialApp. It does not use a real account or card.')}</p>
          {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-600"><XCircle size={18} className="shrink-0" />{error}</p>}
          <button type="button" disabled={processing} onClick={() => submit('approved')} className="vial-primary mt-5 w-full rounded-xl px-5 py-3.5 text-sm font-bold disabled:opacity-50">
            {processing ? tr('Procesando...', 'Processing...') : tr('Confirmar pago simulado', 'Confirm simulated payment')}
          </button>
          <button type="button" disabled={processing} onClick={() => submit('declined')} className="mt-2 w-full rounded-xl px-4 py-2.5 text-xs font-semibold text-[#516B88] hover:bg-[#F4F7FB] disabled:opacity-50">{tr('Simular rechazo', 'Simulate decline')}</button>
        </div>
      </dialog>
    </div>
  );
}
