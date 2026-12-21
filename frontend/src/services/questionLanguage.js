export function questionContent(question, lang) {
  const originalText = question.texto ?? question.texto_pregunta;
  const englishText = question.texto_en ?? question.texto_pregunta_en;
  const originalOptions = question.alternativas || {};
  const englishOptions = question.alternativas_en;
  const keys = Object.keys(originalOptions);
  const complete = !!englishText && !!englishOptions &&
    keys.every(key => typeof englishOptions[key] === 'string' && englishOptions[key].trim()) &&
    Object.keys(englishOptions).length === keys.length;
  const english = lang === 'en' && complete;
  return {
    text: english ? englishText : originalText,
    alternatives: english ? Object.fromEntries(keys.map(key => [key, englishOptions[key]])) : originalOptions,
    explanation: english ? (question.explicacion_en || question.explicacion) : question.explicacion,
    fallback: lang === 'en' && (!complete || (question.explicacion && !question.explicacion_en)),
  };
}
