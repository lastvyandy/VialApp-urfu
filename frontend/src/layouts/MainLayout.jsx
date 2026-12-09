import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useLanguage } from '../context/LanguageContext';

export default function MainLayout() {
  const { tr } = useLanguage();
  const [theme, setTheme] = useState(() => localStorage.getItem('vialapp_theme') === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('vialapp_theme', theme);
  }, [theme]);

  return (
    <div className="vial-shell flex min-h-screen flex-col">
      <Navbar theme={theme} onToggleTheme={() => setTheme(value => value === 'dark' ? 'light' : 'dark')} />
      <main className="flex-1 px-4 pb-12">
        <Outlet />
      </main>
      <footer className="border-t border-[#DDE7F2] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-7">
          <div><Link to="/" className="font-bold text-[#173B63]">VialApp</Link><p className="mt-1 text-xs text-[#6C7B90]">© {new Date().getFullYear()} VialApp</p></div>
          <div className="flex gap-5 text-sm text-[#516B88]">
            <Link to="/glosario" className="hover:underline">{tr('Glosario vial', 'Driving glossary')}</Link>
            <Link to="/planes" className="hover:underline">Premium</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
