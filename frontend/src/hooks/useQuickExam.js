import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api';

export default function useQuickExam(licenseClass) {
  const navigate = useNavigate();
  const [startingExpress, setStartingExpress] = useState(false);
  const [quickError, setQuickError] = useState('');
  const pending = useRef(false);

  async function start(category, mode, mistakes = false) {
    if (pending.current) return;
    pending.current = true;
    setStartingExpress(true);
    setQuickError('');
    try {
      const params = new URLSearchParams({ clase_licencia: licenseClass });
      if (category) params.set('categoria', category);
      const res = await apiFetch(`/tests/${mistakes ? "mistakes" : "quick"}?${params}`, { method: 'POST' });
      navigate(`/test/${res.id}?mode=${mode}`);
    } catch (err) {
      setQuickError(err.message);
    } finally {
      pending.current = false;
      setStartingExpress(false);
    }
  }

  return {
    startingExpress,
    quickError,
    handleStartExpress: () => start(null, 'exam'),
    handleStartTopic: (category) => start(category, 'study'),
    handleStartMistakes: () => start(null, 'study', true),
  };
}
