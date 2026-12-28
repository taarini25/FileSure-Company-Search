import { useState } from 'react';
import { Menu, X, Search } from 'lucide-react';

export default function Navbar({ activePage, onNavigate }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (path) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1280px] items-center justify-between px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleLinkClick('/')}
          className="flex items-center gap-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1a3a5c] text-white shadow-sm">
            <Search className="h-[18px] w-[18px]" strokeWidth={2.25} />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[16px] font-bold tracking-tight text-slate-900">Khoj</span>
            <span className="text-[11px] font-medium text-slate-400">Corporate Registry Search</span>
          </span>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center md:flex" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => handleLinkClick('/')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
              activePage === 'home'
                ? 'bg-[#f1f5f9] text-[#1a3a5c]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            Home
          </button>
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#1a3a5c] hover:text-[#1a3a5c] md:hidden cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <button
              type="button"
              onClick={() => handleLinkClick('/')}
              className={`w-full rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                activePage === 'home'
                  ? 'bg-[#eff6ff] text-[#1a3a5c]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              Home
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
