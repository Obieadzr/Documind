import {
  FileText,
  Home,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { DocSession, ThemeMode } from '../../types/documind';
import { DocuMindLogo } from '../common/DocuMindLogo';
import { ThemeSwitcher } from '../common/ThemeSwitcher';

interface SidebarProps {
  sessions: DocSession[];
  activeSessionId: string;
  isCollapsed: boolean;
  isMobileOpen: boolean;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNewSession: () => void;
  onSelectSession: (sessionId: string) => void;
  onGoHome: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Sidebar({
  sessions,
  activeSessionId,
  isCollapsed,
  isMobileOpen,
  theme,
  onThemeChange,
  onToggleCollapse,
  onCloseMobile,
  onNewSession,
  onSelectSession,
  onGoHome,
}: SidebarProps) {
  const { user, isAuthenticated, openAuthModal, logout } = useAuth();

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-dm-border bg-dm-sidebar">
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center justify-between px-3">
        {!isCollapsed ? (
          <button
            type="button"
            onClick={onGoHome}
            className="rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-dm-hover"
            title="Back to Home"
          >
            <DocuMindLogo size="sm" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoHome}
            className="mx-auto rounded-lg p-1.5 transition-colors hover:bg-dm-hover"
            aria-label="Back to Home"
            title="Back to Home"
          >
            <DocuMindLogo size="sm" showWordmark={false} />
          </button>
        )}

        {!isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} />
          </button>
        )}

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          title="Close sidebar"
          className="rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text lg:hidden"
        >
          <X className="h-4 w-4" strokeWidth={1.6} />
        </button>
      </div>

      {isCollapsed && (
        <div className="hidden justify-center pb-1 lg:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="rounded-lg p-2 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* Perplexity-style clean action row */}
      <div className="px-2.5 pb-2 pt-1">
        <button
          type="button"
          onClick={() => {
            onNewSession();
            onCloseMobile();
          }}
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-dm-text transition-colors hover:bg-dm-hover ${
            isCollapsed ? 'justify-center px-0' : ''
          }`}
          title="New session"
          aria-label="New session"
        >
          <Plus className="h-4 w-4 shrink-0 text-dm-secondary" strokeWidth={1.75} />
          {!isCollapsed && <span>New session</span>}
        </button>
      </div>

      {/* Sessions list */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2">
        {!isCollapsed && (
          <p className="px-2 pb-1.5 text-[11px] font-medium text-dm-subtext">
            Sessions
          </p>
        )}
        <div className="space-y-0.5">
          {sessions.map((session) => {
            const active = session.id === activeSessionId;
            const label = session.document?.filename || session.title;
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => {
                  onSelectSession(session.id);
                  onCloseMobile();
                }}
                title={label}
                aria-current={active ? 'page' : undefined}
                className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] transition-colors duration-150 ${
                  active
                    ? 'bg-dm-elevated font-medium text-dm-text'
                    : 'text-dm-secondary hover:bg-dm-hover/60 hover:text-dm-text'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <FileText
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? 'text-dm-brand' : 'text-dm-subtext group-hover:text-dm-text'
                  }`}
                  strokeWidth={1.6}
                />
                {!isCollapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{label}</p>
                    <p className="text-[11px] text-dm-subtext">
                      {session.document
                        ? `${session.messages.length} Q&A`
                        : 'No document'}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="space-y-2 border-t border-dm-border p-2.5">
        {!isCollapsed ? (
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[12px] font-medium text-dm-secondary transition-colors hover:bg-dm-hover hover:text-dm-text"
            >
              <Home className="h-3.5 w-3.5" strokeWidth={1.6} />
              Home
            </button>
            <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Home"
              title="Home"
              className="rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
            >
              <Home className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        )}

        {isAuthenticated && user ? (
          <div
            className={`flex items-center rounded-xl border border-dm-border bg-dm-surface p-2 ${
              isCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-dm-brand/15 font-mono text-[10px] font-semibold text-dm-brand">
                {getInitials(user.name)}
              </span>
              {!isCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-dm-text">
                    {user.name}
                  </p>
                  <p className="truncate text-[10px] text-dm-subtext">{user.email}</p>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-lg p-1 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-dm-secondary transition-colors hover:bg-dm-hover hover:text-dm-text ${
              isCollapsed ? 'justify-center px-0' : ''
            }`}
            title="Sign in"
            aria-label="Sign in"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            {!isCollapsed && <span>Sign In</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 ease-out lg:block ${
          isCollapsed ? 'w-14' : 'w-56'
        }`}
      >
        {sidebarContent}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
