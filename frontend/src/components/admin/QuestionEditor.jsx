import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X, Save, ImagePlus } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { QUESTION_CATEGORIES } from '../../data/questionCategories';
import QuestionImages from '../exams/QuestionImages';
import { apiFetch } from '../../api';

const inputStyle = 'w-full rounded-xl border border-[#C7D8FA] bg-white px-3 py-2 text-sm';
const secondary = 'rounded-xl border border-[#C7D8FA] px-3 py-2 text-sm font-semibold text-[#2457D6]';
const letters = 'ABCDEF';

export default function QuestionEditor({ question, onClose, onSaved }) {
  const { lang, tr, trCategory } = useLanguage();
  const dialog = useRef(null);
  const pending = useRef(false);
  const fileRead = useRef(0);
  const [text, setText] = useState(question?.texto || '');
  const [textEn, setTextEn] = useState(question?.texto_en || '');
  const [category, setCategory] = useState(question?.categoria || QUESTION_CATEGORIES[0].id);
  const [classes, setClasses] = useState(question?.clase_licencia?.split(',').map(c => c.trim()) || ['Clase B']);
  const [options, setOptions] = useState(() => Object.entries(question?.alternativas || { A: '', B: '', C: '' })
    .sort().map(([letter, value]) => ({ text: value, textEn: question?.alternativas_en?.[letter] || '', correct: question?.respuestas_correctas?.includes(letter) || false })));
  const [explanation, setExplanation] = useState(question?.explicacion || '');
  const [explanationEn, setExplanationEn] = useState(question?.explicacion_en || '');
  const [imageAction, setImageAction] = useState('keep');
  const [image, setImage] = useState(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current.showModal();
    return () => { fileRead.current++; };
  }, []);

  function changeOption(index, changes) {
    setOptions(old => old.map((item, i) => i === index ? { ...item, ...changes } : item));
  }

  function resetImage(action) {
    fileRead.current++;
    setReading(false);
    setImage(null);
    setImageAction(action);
  }

  function chooseImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError(tr('Selecciona JPG, PNG o WebP de hasta 2 MB.', 'Choose a JPG, PNG or WebP image up to 2 MB.'));
      return;
    }
    const id = ++fileRead.current;
    setReading(true);
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (id !== fileRead.current) return;
      setImage(reader.result);
      setImageAction('replace');
      setReading(false);
    };
    reader.onerror = () => {
      if (id !== fileRead.current) return;
      setReading(false);
      setError(tr('No se pudo leer la imagen.', 'Could not read the image.'));
    };
    reader.readAsDataURL(file);
  }

  async function save(event) {
    event.preventDefault();
    if (pending.current || reading) return;
    setError('');
    if (!text.trim() || !textEn.trim() || !classes.length || options.some(o => !o.text.trim() || !o.textEn.trim()) || !options.some(o => o.correct) || Boolean(explanation.trim()) !== Boolean(explanationEn.trim())) {
      setError(tr('Completa el enunciado y las alternativas en ambos idiomas, selecciona una licencia y respuestas correctas. Si hay explicación, inclúyela en los dos idiomas.',
        'Complete the question and alternatives in both languages, choose a license class and correct answers. Include explanations in both languages or neither.'));
      return;
    }
    if (!question && (imageAction !== 'replace' || !image)) {
      setError(tr('Adjunta una ilustración para publicar la pregunta.', 'Attach an illustration to publish the question.'));
      return;
    }
    const payload = {
      texto: text, texto_en: textEn, categoria: category, clases: classes, explicacion: explanation, explicacion_en: explanationEn || null,
      alternativas: Object.fromEntries(options.map((o, i) => [letters[i], o.text])),
      alternativas_en: Object.fromEntries(options.map((o, i) => [letters[i], o.textEn])),
      respuestas_correctas: options.flatMap((o, i) => o.correct ? [letters[i]] : []),
      image_action: imageAction, image_data: imageAction === 'replace' ? image : null,
    };
    pending.current = true;
    setSaving(true);
    try {
      const saved = await apiFetch(question ? `/admin/questions/${question.id}` : '/admin/questions',
        { method: question ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="vial-question-dialog" aria-labelledby="question-editor-title"
      onCancel={event => { event.preventDefault(); if (!pending.current) onClose(); }}>
      <form onSubmit={save} className="space-y-5 p-5 sm:p-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 id="question-editor-title" className="text-xl font-bold text-[#173B63]">{question ? tr('Editar pregunta', 'Edit question') : tr('Nueva pregunta', 'New question')}</h2>
            {question && <p className="mt-1 text-xs text-[#516B88]">{tr('Referencia', 'Reference')}: {question.nro}</p>}
          </div>
          <button type="button" disabled={saving} onClick={onClose} aria-label={tr('Cerrar', 'Close')} className="vial-icon-button"><X size={20}/></button>
        </header>
        <fieldset disabled={saving} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-semibold">
              <span>{tr('Enunciado en español', 'Question in Spanish')}</span>
              <textarea required maxLength={4000} rows={4} value={text} onChange={e => setText(e.target.value)} className={inputStyle}/>
            </label>
            <label className="block space-y-1 text-sm font-semibold">
              <span>{tr('Enunciado en inglés', 'Question in English')}</span>
              <textarea required maxLength={4000} rows={4} value={textEn} onChange={e => setTextEn(e.target.value)} className={inputStyle}/>
            </label>
          </div>
          <label className="block space-y-1 text-sm font-semibold">
            <span>{tr('Categoría', 'Category')}</span>
            <select value={category} onChange={e => setCategory(e.target.value)} className={inputStyle}>
              {QUESTION_CATEGORIES.map(c => <option key={c.id} value={c.id}>{trCategory(c.id)}</option>)}
            </select>
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">{tr('Clases de licencia', 'License classes')}</legend>
            <div className="flex flex-wrap gap-4">
              {['Clase B', 'Clase C'].map(c => <label key={c} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={classes.includes(c)} onChange={e => setClasses(old => e.target.checked ? [...old, c] : old.filter(x => x !== c))}/>
                {tr(c, c.replace('Clase', 'Class'))}
              </label>)}
            </div>
          </fieldset>
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">{tr('Alternativas', 'Answer options')}</h3>
              <button type="button" disabled={options.length >= 6} className={secondary + ' inline-flex items-center gap-1 disabled:opacity-40'}
                onClick={() => setOptions(old => [...old, { text: '', textEn: '', correct: false }])}><Plus size={16}/>{tr('Agregar', 'Add')}</button>
            </div>
            <p className="text-xs text-[#516B88]">{tr('Marca todas las respuestas correctas.', 'Check every correct answer.')}</p>
            {options.map((o, i) => <div key={i} className="flex items-center gap-2">
              <input type="checkbox" aria-label={tr(`Respuesta ${letters[i]} correcta`, `Answer ${letters[i]} is correct`)}
                checked={o.correct} onChange={e => changeOption(i, { correct: e.target.checked })}/>
              <span className="text-sm font-bold">{letters[i]}</span>
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                <input required aria-label={`Alternativa ${letters[i]} (ES)`} placeholder="Español" maxLength={2000} value={o.text} onChange={e => changeOption(i, { text: e.target.value })} className={inputStyle + ' min-w-0'}/>
                <input required aria-label={`Option ${letters[i]} (EN)`} placeholder="English" maxLength={2000} value={o.textEn} onChange={e => changeOption(i, { textEn: e.target.value })} className={inputStyle + ' min-w-0'}/>
              </div>
              <button type="button" disabled={options.length <= 2} onClick={() => setOptions(old => old.filter((_, j) => j !== i))}
                aria-label={tr(`Eliminar alternativa ${letters[i]}`, `Remove option ${letters[i]}`)} className="p-2 text-red-600 disabled:opacity-30"><Trash2 size={17}/></button>
            </div>)}
          </section>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-semibold">
              <span>{tr('Explicación en español (opcional)', 'Spanish explanation (optional)')}</span>
              <textarea rows={3} maxLength={8000} value={explanation} onChange={e => setExplanation(e.target.value)} className={inputStyle}/>
            </label>
            <label className="block space-y-1 text-sm font-semibold">
              <span>{tr('Explicación en inglés (opcional)', 'English explanation (optional)')}</span>
              <textarea rows={3} maxLength={8000} value={explanationEn} onChange={e => setExplanationEn(e.target.value)} className={inputStyle}/>
            </label>
          </div>
          <section className="space-y-2 rounded-xl border border-[#DDE7F2] p-3">
            <h3 className="flex items-center gap-2 text-sm font-bold"><ImagePlus size={18}/>{tr('Ilustración (obligatoria)', 'Illustration (required)')}</h3>
            {imageAction === 'replace' && image ? <img src={image} alt={tr('Vista previa', 'Preview')} className="mx-auto max-h-52 max-w-full rounded-xl object-contain"/> :
              imageAction === 'keep' && question ? <QuestionImages number={question.nro} imageRef={question.image_ref}/> : null}
            <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={tr('Adjuntar imagen', 'Attach image')} onChange={chooseImage} className="block w-full text-xs"/>
            <p className="text-xs text-[#516B88]">JPG, PNG, WebP · 2 MB</p>
            {reading && <p role="status" className="text-xs">{tr('Leyendo imagen…', 'Reading image…')}</p>}
            <div className="flex flex-wrap gap-2">
              {!question && image && <button type="button" className={secondary} onClick={() => resetImage('keep')}>{tr('Cancelar selección', 'Clear selection')}</button>}
              {question && imageAction !== 'keep' && <button type="button" className={secondary} onClick={() => resetImage('keep')}>{tr('Conservar original', 'Keep original')}</button>}
            </div>
          </section>
          <details className="rounded-xl border border-[#DDE7F2] p-3">
            <summary className="cursor-pointer text-sm font-bold text-[#2457D6]">{tr('Vista previa de la pregunta', 'Question preview')}</summary>
            <p className="mt-3 text-sm font-semibold">{(lang === 'en' ? textEn : text) || tr('Enunciado', 'Question')}</p>
            <div className="mt-3 space-y-2">{options.map((o, i) => <p key={i} className={`rounded-lg p-2 text-sm ${o.correct ? 'bg-[#E7F8EF] text-[#148449]' : 'bg-[#F4F7FB] text-[#516B88]'}`}>{letters[i]}) {lang === 'en' ? o.textEn : o.text}</p>)}</div>
          </details>
        </fieldset>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose} className={secondary}>{tr('Cancelar', 'Cancel')}</button>
          <button type="submit" disabled={saving || reading} className="vial-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50"><Save size={17}/>{saving ? tr('Guardando…', 'Saving…') : tr('Guardar pregunta', 'Save question')}</button>
        </footer>
      </form>
    </dialog>
  );
}
