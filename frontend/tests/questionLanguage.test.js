import test from 'node:test';
import assert from 'node:assert/strict';
import { questionContent } from '../src/services/questionLanguage.js';

const bilingual = {
  texto: '¿Cuál?', texto_en: 'Which one?',
  alternativas: { A: 'Primera', B: 'Segunda' },
  alternativas_en: { B: 'Second', A: 'First' },
  explicacion: 'Explicación', explicacion_en: 'Explanation',
};

test('switches question, option text and explanation without changing answer letters', () => {
  assert.deepEqual(questionContent(bilingual, 'en'), {
    text: 'Which one?', alternatives: { A: 'First', B: 'Second' }, explanation: 'Explanation', fallback: false,
  });
  assert.deepEqual(Object.keys(questionContent(bilingual, 'en').alternatives), ['A', 'B']);
  assert.equal(questionContent(bilingual, 'es').text, '¿Cuál?');
});

test('historic snapshots use the same language selection', () => {
  const { texto, texto_en, ...rest } = bilingual;
  assert.equal(questionContent({ ...rest, texto_pregunta: texto, texto_pregunta_en: texto_en }, 'en').text, 'Which one?');
});

test('incomplete translations fall back to the original question as a unit', () => {
  const content = questionContent({ ...bilingual, alternativas_en: { A: 'First' } }, 'en');
  assert.equal(content.text, bilingual.texto);
  assert.deepEqual(content.alternatives, bilingual.alternativas);
  assert.equal(content.fallback, true);
});
