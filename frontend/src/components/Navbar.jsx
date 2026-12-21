import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Home, BookOpen, ClipboardList, BarChart3, History, Crown, UserRound, ShieldCheck, LogOut, Globe, Moon, Sun, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import BrandLogo from './BrandLogo';

export default function Navbar({ theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const { lang, toggleLang, tr } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { to: '/', label: tr('Inicio', 'Home'), Icon: Home },
    { to: '/estudio', label: tr('Estudio', 'Study'), Icon: BookOpen },
    { to: '/examenes', label: tr('Exámenes', 'Exams'), Icon: ClipboardList },
    { to: '/progreso', label: tr('Progreso', 'Progress'), Icon: BarChart3 },
    { to: '/historial', label: tr('Historial', 'History'), Icon: History },
    { to: '/planes', label: user?.is_premium ? tr('Mi plan', 'My plan') : 'Premium', Icon: Crown },
    { to: '/perfil', label: tr('Perfil', 'Profile'), Icon: UserRound },
    ...(user?.is_admin ? [{ to: '/admin', label: 'Admin', Icon: ShieldCheck }] : []),
  ];

  function signOut() {
    setMenuOpen(false);
    logout();
    navigate('/');
  }

  const dark = theme === 'dark';

  return (
    <header className="sticky top-0 z-40 border-b border-[#DDE7F2] bg-white">
      <div className="mx-auto flex min-h-[72px] max-w-[1500px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="VialApp" onClick={() => setMenuOpen(false)} className="vial-logo shrink-0 rounded-lg p-1">
          <BrandLogo />
        </Link>
        {user && (
          <nav aria-label={tr('Navegación principal', 'Main navigation')} className={`${menuOpen ? 'flex' : 'hidden'} order-last w-full flex-col gap-1 pb-3 xl:flex xl:flex-row xl:items-center xl:justify-center xl:pb-3 2xl:order-none 2xl:w-auto 2xl:pb-0`}>
            {links.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} end onClick={() => setMenuOpen(false)}
                className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-[#EAF1FF] text-[#2457D6]' : 'text-[#516B88] hover:bg-[#F4F7FB]'}`}>
                <Icon size={17} className={to === '/planes' ? 'text-amber-600' : ''} />{label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={toggleLang} title={tr('Cambiar idioma', 'Change language')} className="vial-icon-button">
            <Globe size={17} /><span className="text-xs font-bold">{lang.toUpperCase()}</span>
          </button>
          <button type="button" onClick={onToggleTheme} aria-pressed={dark} aria-label={dark ? tr('Modo claro', 'Light mode') : tr('Modo oscuro', 'Dark mode')} title={dark ? tr('Modo claro', 'Light mode') : tr('Modo oscuro', 'Dark mode')} className="vial-icon-button">
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          {user ? (
            <>
              <button type="button" onClick={signOut} title={tr('Cerrar sesión', 'Sign out')} aria-label={tr('Cerrar sesión', 'Sign out')} className="vial-icon-button"><LogOut size={18} /><span className="hidden text-xs font-semibold sm:inline">{tr('Salir', 'Sign out')}</span></button>
              <button type="button" aria-label={tr('Menú', 'Menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)} className="vial-icon-button vial-menu-toggle">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-[#2457D6]">{tr('Iniciar sesión', 'Sign in')}</Link>
              <Link to="/register" className="vial-primary rounded-lg px-3 py-2 text-sm font-semibold">{tr('Registrarse', 'Sign up')}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
