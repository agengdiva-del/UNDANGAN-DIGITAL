import { LayoutDashboard, LogIn, LogOut, Mail, QrCode, Users } from 'lucide-react';
import type { ActiveTab } from '../types';

interface HeaderNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  userEmail: string | null;
  userLabel: string | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof Mail }[] = [
  { id: 'undangan', label: 'Undangan', shortLabel: 'Undangan', icon: Mail },
  { id: 'pemindai', label: 'Pemindai', shortLabel: 'Pindai', icon: QrCode },
  { id: 'tamu', label: 'Daftar Tamu', shortLabel: 'Tamu', icon: Users },
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
];

export function HeaderNav({
  activeTab,
  onTabChange,
  userEmail,
  userLabel,
  authLoading,
  onSignIn,
  onSignOut,
}: HeaderNavProps) {
  return (
    <>
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-surface/95 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => onTabChange('undangan')}
            className="font-display text-xl md:text-2xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
          >
            Undangan Digital
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-deep ${
                    isActive
                      ? 'text-emerald-deep font-semibold after:absolute after:left-0 after:right-0 after:-bottom-[19px] after:h-[2px] after:bg-emerald-deep'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {authLoading ? (
              <span className="text-xs text-ink-muted whitespace-nowrap">Memuat...</span>
            ) : userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`Keluar dari ${userEmail}`}
                className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-line bg-surface text-ink text-xs font-medium hover:bg-canvas transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-deep"
              >
                <span className="hidden sm:inline max-w-[120px] truncate">{userLabel || userEmail.split('@')[0]}</span>
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-emerald-deep text-white text-xs font-medium hover:bg-emerald-mid transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Masuk Panitia</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-surface/95 backdrop-blur-md border-t border-line grid grid-cols-4 items-center"
        aria-label="Navigasi seluler"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brass ${
                isActive ? 'text-ink font-semibold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className="text-[11px] leading-tight whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
