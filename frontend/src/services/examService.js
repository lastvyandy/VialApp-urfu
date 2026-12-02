import { apiFetch } from '../api';

export function getExams(licenseClass) {
  return apiFetch(`/tests/?clase_licencia=${encodeURIComponent(licenseClass)}`);
}

export function getExam(testId) {
  return apiFetch(`/tests/${encodeURIComponent(testId)}`);
}

export function getExamHistory() {
  return apiFetch('/users/me/tests');
}
