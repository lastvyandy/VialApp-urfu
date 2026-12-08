import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import TextInput from '../components/common/TextInput';
import logo from '../assets/logoVertical.svg';

export default function LoginPage() {
  const { login } = useAuth();
  const { tr } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[#D7E4F6] bg-white p-6 shadow-sm sm:p-8">
      <img src={logo} alt="VialApp" className="vial-auth-logo mx-auto mb-5 h-24 w-auto" />
      <h1 className="text-2xl font-black text-[#173B63]">
        {tr('Iniciar Sesión', 'Sign In')}
      </h1>
      <p className="mt-1 text-sm text-[#6C7B90]">
        {tr(
          'Ingresa a VialApp para practicar tus exámenes teóricos.',
          'Sign in to VialApp to practice your driving theory exams.'
        )}
      </p>

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-600">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
       


      <TextInput
        label={tr('Correo o Usuario', 'Email or Username')}
        value={email}
        onChange={setEmail}
        placeholder="usuario@correo.cl"
        autoComplete="username"
      />

      <TextInput
        label={tr('Contraseña', 'Password')}
        type="password"
        value={password}
        onChange={setPassword}
        placeholder="••••••••"
        autoComplete="current-password"
      />

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#2457D6] py-3 text-sm font-black text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting
            ? tr('Ingresando...', 'Signing in...')
            : tr('Entrar', 'Sign In')}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-[#6C7B90]">
        {tr('¿No tienes cuenta?', "Don't have an account?")}{' '}
        <Link to="/register" className="font-bold text-[#2457D6] underline">
          {tr('Regístrate aquí', 'Sign up here')}
        </Link>
      </p>
    </div>
  );
}
