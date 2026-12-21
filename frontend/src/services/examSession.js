export function readDraft(key, storage = sessionStorage) {
  try {
    const draft = JSON.parse(storage.getItem(key));
    return draft && typeof draft === 'object' ? draft : null;
  } catch {
    return null;
  }
}

export function writeDraft(key, value, storage = sessionStorage) {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* Storage unavailable. */ }
}

export function clearDraft(key, storage = sessionStorage) {
  try { storage.removeItem(key); } catch { /* Storage unavailable. */ }
}

export function secondsRemaining(deadline, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function correctionQuestions(questions, results) {
  const byId = new Map(results.map(result => [result.question_id, result]));
  return questions.map(question => {
    const result = byId.get(question.id);
    return result ? { ...question, correct_answers: result.correct_answers, explicacion: result.explicacion, explicacion_en: result.explicacion_en } : question;
  });
}


export function questionRevisions(questions) {
  return Object.fromEntries(questions.map(question => [question.id, question.revision]));
}

export function sameRevisions(saved, questions) {
  const current = questionRevisions(questions);
  return !!saved && Object.keys(saved).length === Object.keys(current).length &&
    Object.entries(current).every(([id, version]) => saved[id] === version);
}
