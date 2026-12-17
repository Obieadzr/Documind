import { ArrowRight, LogOut, Menu, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { ThemeMode } from '../../types/documind';
import { DocuMindLogo } from '../common/DocuMindLogo';
import { ThemeSwitcher } from '../common/ThemeSwitcher';

interface NavbarProps {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onOpenWorkspace: () => void;
}

const NAV_LINKS = [
  { id: 'see-it-work', label: 'How it Works' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'api-docs', label: 'Docs' },
] as const;

export function Navbar({ theme, onThemeChange, onOpenWorkspace }: NavbarProps) {
  const { user, isAuthenticated, openAuthModal, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const elements = NAV_LINKS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (elements.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActiveSection(visible.target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-dm-border/60 bg-dm-bg transition-colors">
      <div className="mx-auto grid h-16 w-full max-w-[1440px] grid-cols-2 items-center px-5 sm:px-8 md:grid-cols-3 lg:px-12">
        {/* Left: Brand */}
        <div className="justify-self-start">
          <a
            href="#top"
            onClick={() => setActiveSection('')}
            className="inline-flex items-center rounded-md py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-dm-brand/40"
            aria-label="DocuMind Home"
          >
            <DocuMindLogo />
          </a>
        </div>

        {/* Center: True 3-column centered links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center justify-center gap-6 justify-self-center md:flex lg:gap-8"
        >
          {NAV_LINKS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={() => setActiveSection(item.id)}
                className={`relative whitespace-nowrap py-1 text-[13px] font-medium transition-colors duration-150 ${
                  isActive
                    ? 'text-dm-text'
                    : 'text-dm-secondary hover:text-dm-text'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[1.5px] rounded-full bg-dm-brand"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Right: Theme selector, Log in, Try DocuMind */}
        <div className="hidden items-center justify-end gap-3.5 justify-self-end md:flex">
          <ThemeSwitcher theme={theme} onChange={onThemeChange} />

          {isAuthenticated && user ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-dm-border bg-dm-surface py-1 pl-3 pr-1.5 text-xs font-medium text-dm-text">
              <User className="h-3.5 w-3.5 text-dm-subtext" strokeWidth={1.6} />
              <span className="max-w-[110px] truncate">{user.name}</span>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-full p-1 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-dm-secondary transition-colors hover:text-dm-text"
            >
              Log in
            </button>
          )}

          <button
            type="button"
            onClick={onOpenWorkspace}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-dm-accent px-4 py-1.5 text-[13px] font-medium text-dm-accent-fg transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
          >
            Try DocuMind
          </button>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center justify-end gap-2 justify-self-end md:hidden">
          <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dm-border bg-dm-surface text-dm-text transition-colors hover:bg-dm-hover"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.6} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-dm-border bg-dm-bg px-5 py-4 md:hidden">
          <div className="flex flex-col gap-1 text-[13px] font-medium text-dm-secondary">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileOpen(false);
                }}
                className="rounded-lg px-3 py-2 transition-colors hover:bg-dm-surface hover:text-dm-text"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-dm-border pt-3">
              {isAuthenticated && user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-dm-border bg-dm-surface px-4 py-2 text-[13px] font-medium text-dm-text"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Sign out ({user.name})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal('signin');
                  }}
                  className="rounded-full border border-dm-border bg-dm-surface px-4 py-2 text-[13px] font-medium text-dm-text"
                >
                  Log in
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenWorkspace();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-dm-accent px-4 py-2 text-[13px] font-medium text-dm-accent-fg"
              >
                Try DocuMind
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
