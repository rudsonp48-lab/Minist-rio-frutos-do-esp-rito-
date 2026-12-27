import { Search } from 'lucide-react';
import { useTheme } from '../../lib/ThemeContext';
import { useLocation } from 'react-router-dom';
import NotificationCenter from '../NotificationCenter';

export default function TopBar() {
  const { themeColor } = useTheme();
  const location = useLocation();

  if (
    location.pathname.startsWith('/chat') ||
    (location.pathname === '/social' && location.search.includes('tab=chat'))
  ) {
    return null;
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-40 lg:hidden px-4 pt-4 pb-2 bg-gradient-to-b from-white/90 via-white/80 to-transparent dark:from-black/90 dark:via-black/80 dark:to-transparent backdrop-blur-sm pointer-events-none">
      <div className="flex items-center justify-end gap-2 pointer-events-auto">
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('open-global-search'))}
          className="w-11 h-11 flex items-center justify-center bg-white/70 dark:bg-[#1C1C1E]/80 backdrop-blur-md rounded-full shadow-[0_4px_16px_rgba(0,0,0,0.1)] border border-black/5 dark:border-white/10 active:scale-95 transition-transform text-black dark:text-white"
          title="Busca Global"
        >
          <Search className="w-5 h-5 text-white/80" />
        </button>
        <NotificationCenter />


      </div>
    </div>
  );
}
