import test from 'node:test';
import assert from 'node:assert/strict';
import { secondsRemaining, correctionQuestions, readDraft, writeDraft, clearDraft, questionRevisions, sameRevisions } from '../src/services/examSession.js';

test('the timer uses the actual deadline and never becomes negative', () => {
  assert.equal(secondsRemaining(10000, 1000), 9);
  assert.equal(secondsRemaining(10000, 9100), 1);
  assert.equal(secondsRemaining(10000, 20000), 0);
});

test('drafts persist answers and deadlines without sharing between attempts', () => {
  const data = new Map();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  const draft = { answers: { 1: ['A'] }, deadline: 12345, currentIndex: 1 };
  writeDraft('user-a:1:exam', draft, storage);
  assert.deepEqual(readDraft('user-a:1:exam', storage), draft);
  assert.equal(readDraft('user-b:1:exam', storage), null);
  data.set('bad', '{broken');
  assert.equal(readDraft('bad', storage), null);
  clearDraft('user-a:1:exam', storage);
  assert.equal(readDraft('user-a:1:exam', storage), null);
});

test('correction adds answers without mutating the original exam', () => {
  const original = [{ id: 2, nro_pregunta: 10, texto: 'Question' }, { id: 3 }];
  const corrected = correctionQuestions(original, [{ question_id: 2, correct_answers: ['B'], explicacion: 'Explanation' }]);
  assert.deepEqual(corrected[0].correct_answers, ['B']);
  assert.equal(corrected[0].nro_pregunta, 10);
  assert.equal(corrected[0].explicacion, 'Explanation');
  assert.equal(original[0].correct_answers, undefined);
  assert.deepEqual(corrected[1], original[1]);
});


test('a saved attempt is invalidated if any question revision changes', () => {
  const questions = [{ id: 1, revision: 'current' }, { id: 2, revision: 'second' }];
  const saved = questionRevisions(questions);
  assert.equal(sameRevisions(saved, questions), true);
  assert.equal(sameRevisions(saved, [{ id: 1, revision: 'changed' }, questions[1]]), false);
  assert.equal(sameRevisions(saved, [questions[0]]), false);
  assert.equal(sameRevisions(null, questions), false);
});
