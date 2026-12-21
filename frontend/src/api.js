export const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000/api/v1' : '/api/v1');

export async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    ...(options.headers || {}),
  };

  if (!(options.body instanceof URLSearchParams) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401 && token && localStorage.getItem('token') === token) {
      window.dispatchEvent(new CustomEvent('vialapp:session-expired'));
    }
    let errorMsg = `HTTP error: ${response.status}`;
    try {
      const errData = await response.json();
      const detail = errData.detail || errData.message;
      if (typeof detail === 'string' && detail) errorMsg = detail;
      else if (Array.isArray(detail)) errorMsg = detail.map(item => item.msg).join('; ');
    } catch {
      // ignore json parse error
    }
    const error = new Error(errorMsg);
    error.status = response.status;
    throw error;
  }

  return response.json();
}
