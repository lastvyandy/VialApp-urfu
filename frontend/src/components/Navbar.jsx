import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  FileText,
  History,
  BookOpen,
  ShieldCheck,
  LogOut,
  Crown,
  Sparkles,
  Globe,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import logo from '../assets/logoHorizontal.svg';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { lang, toggleLang, tr } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinks = [
    { name: tr('Inicio', 'Home'), path: '/' },
    { name: tr('Exámenes', 'Exams'), path: '/examenes', icon: FileText },
    { name: tr('Glosario', 'Glossary'), path: '/glosario', icon: BookOpen },
    { name: tr('Historial', 'History'), path: '/historial', icon: History },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#D7E4F6] bg-white/95 backdrop-blur-md shadow-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        {/* Logo */}
        <Link to="/" className="shrink-0" aria-label="VialApp">
          <img src={logo} alt="VialApp" className="h-11 w-auto sm:h-12" />
        </Link>

        {user ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 lg:w-auto sm:gap-4">
            <nav className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              {navLinks.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end
                  className={({ isActive }) => `flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-black transition-all ${
                    isActive
                      ? 'bg-[#2457D6] text-white shadow-xs'
                      : 'text-[#516B88] hover:bg-[#F4F7FF] hover:text-[#2457D6]'
                  }`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  <span>{name}</span>
                </NavLink>
              ))}

              <Link
                to="/planes"
                className={`flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-black transition ${
                  location.pathname === '/planes'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : user.is_premium
                      ? 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                      : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs hover:opacity-95'
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                <span>
                  {user.is_premium
                    ? tr('Mi Plan', 'My Plan')
                    : tr('Hazte Premium', 'Go Premium')}
                </span>
              </Link>

              {user.is_admin && (
                <Link
                  to="/admin"
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-black transition ${
                    location.pathname === '/admin'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
              {/* Toggle Idioma */}
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1 rounded-xl border border-[#C7D8FA] bg-[#F4F7FF] px-2.5 py-1.5 text-xs font-black text-[#2457D6] hover:bg-[#EAF1FF] transition"
                title={tr('Cambiar a Inglés', 'Switch to Spanish')}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{lang.toUpperCase()}</span>
              </button>

              <Link
                to="/perfil"
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  location.pathname === '/perfil'
                    ? 'bg-[#EAF1FF] text-[#2457D6]'
                    : 'text-[#173B63] hover:bg-slate-100'
                }`}
                title={tr('Mi Perfil', 'My Profile')}
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2457D6] text-white text-[11px] font-black">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <span className="hidden md:inline font-black">{user.username}</span>
                {user.is_premium && (
                  <Crown
                    className="h-3.5 w-3.5 text-amber-500"
                    title={tr('Cuenta Premium', 'Premium Account')}
                  />
                )}
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-xl border border-slate-200 p-2 text-xs font-bold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition"
                title={tr('Cerrar sesión', 'Log out')}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {/* Toggle Idioma Visitantes */}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 rounded-xl border border-[#C7D8FA] bg-[#F4F7FF] px-2.5 py-2 text-xs font-black text-[#2457D6] hover:bg-[#EAF1FF] transition"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <Link
              to="/glosario"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[#516B88] hover:text-[#2457D6]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{tr('Glosario', 'Glossary')}</span>
            </Link>

            <Link
              to="/login"
              className="rounded-xl border border-[#C7D8FA] bg-white px-3.5 py-2 text-xs font-black text-[#2457D6] hover:bg-[#F4F7FF] transition"
            >
              {tr('Iniciar Sesión', 'Sign In')}
            </Link>

            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2457D6] px-3.5 py-2 text-xs font-black text-white shadow-xs hover:bg-blue-700 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{tr('Crear Cuenta Gratis', 'Free Sign Up')}</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
