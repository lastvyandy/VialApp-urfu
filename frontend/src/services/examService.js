import { apiFetch } from '../api';

export function getExams(licenseClass) {
  return apiFetch(`/tests/?clase_licencia=${encodeURIComponent(licenseClass)}`);
}

export function getExam(testId, mode = 'exam') {
  return apiFetch(`/tests/${encodeURIComponent(testId)}?mode=${encodeURIComponent(mode)}`);
}

export function getExamHistory() {
  return apiFetch('/users/me/tests');
}

export function getExamResult(resultId) {
  return apiFetch(`/users/me/tests/${encodeURIComponent(resultId)}`);
}
