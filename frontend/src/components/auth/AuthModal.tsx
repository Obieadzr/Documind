import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError } from '../../services/api';
import { DocuMindLogo } from '../common/DocuMindLogo';

export function AuthModal() {
  const {
    isAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    closeAuthModal,
    login,
    register,
    demoLogin,
  } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  useEffect(() => {
    setError(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [authModalMode, isAuthModalOpen]);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) return null;

  const isRegister = authModalMode === 'register';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (isRegister) {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        await register({ name: name.trim(), email: trimmedEmail, password });
      } else {
        await login({ email: trimmedEmail, password });
      }
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Authentication failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setIsDemoLoading(true);
    try {
      await demoLogin();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Demo sign-in is currently unavailable.');
      }
    } finally {
      setIsDemoLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="dm-modal-in relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-dm-border-strong bg-dm-elevated p-6 shadow-xl sm:p-7">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close authentication modal"
          title="Close"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <div className="mb-5 flex flex-col items-center text-center">
          <DocuMindLogo className="mb-3" />
          <h2
            id="auth-modal-title"
            className="text-[19px] font-semibold tracking-[-0.015em] text-dm-text"
          >
            Sign in or create an account
          </h2>
          <p className="mt-1 text-[13px] text-dm-secondary">
            {isRegister
              ? 'Create a local account for your DocuMind workspace.'
              : 'Sign in to access your DocuMind document workspace.'}
          </p>
        </div>

        {/* Mode toggle */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mb-5 grid grid-cols-2 rounded-xl border border-dm-border bg-dm-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            onClick={() => setAuthModalMode('signin')}
            className={`rounded-lg py-1.5 text-[13px] font-medium transition-colors ${
              !isRegister
                ? 'bg-dm-elevated text-dm-text ring-1 ring-dm-border'
                : 'text-dm-subtext hover:text-dm-text'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            onClick={() => setAuthModalMode('register')}
            className={`rounded-lg py-1.5 text-[13px] font-medium transition-colors ${
              isRegister
                ? 'bg-dm-elevated text-dm-text ring-1 ring-dm-border'
                : 'text-dm-subtext hover:text-dm-text'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-dm-danger/30 bg-dm-danger/10 px-3.5 py-2.5 text-[13px] text-dm-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {isRegister && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-[12px] font-medium text-dm-secondary"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full rounded-xl border border-dm-border-strong bg-dm-surface px-3.5 py-2 text-[14px] text-dm-text placeholder:text-dm-subtext/75 focus:border-dm-brand focus:outline-none focus:ring-2 focus:ring-dm-brand/20"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-[12px] font-medium text-dm-secondary"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-dm-border-strong bg-dm-surface px-3.5 py-2 text-[14px] text-dm-text placeholder:text-dm-subtext/75 focus:border-dm-brand focus:outline-none focus:ring-2 focus:ring-dm-brand/20"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-[12px] font-medium text-dm-secondary"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full rounded-xl border border-dm-border-strong bg-dm-surface py-2 pl-3.5 pr-10 text-[14px] text-dm-text placeholder:text-dm-subtext/75 focus:border-dm-brand focus:outline-none focus:ring-2 focus:ring-dm-brand/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          {isRegister && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="mb-1.5 block text-[12px] font-medium text-dm-secondary"
              >
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-xl border border-dm-border-strong bg-dm-surface py-2 pl-3.5 pr-10 text-[14px] text-dm-text placeholder:text-dm-subtext/75 focus:border-dm-brand focus:outline-none focus:ring-2 focus:ring-dm-brand/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  title={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isDemoLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-dm-accent px-4 py-2.5 text-[13px] font-medium text-dm-accent-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-4 text-center text-[12px] text-dm-subtext">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setAuthModalMode('signin')}
                className="font-medium text-dm-text underline-offset-4 hover:underline"
              >
                Sign in
              </button>
            </>
          ) : (
            <>
              New to DocuMind?{' '}
              <button
                type="button"
                onClick={() => setAuthModalMode('register')}
                className="font-medium text-dm-text underline-offset-4 hover:underline"
              >
                Create an account
              </button>
            </>
          )}
        </div>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-dm-border" />
          <span className="text-[11px] uppercase tracking-wider text-dm-subtext">or</span>
          <div className="h-px flex-1 bg-dm-border" />
        </div>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={isSubmitting || isDemoLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dm-border bg-dm-surface px-4 py-2 text-[12px] font-medium text-dm-secondary transition-colors hover:border-dm-border-strong hover:bg-dm-hover hover:text-dm-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isDemoLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-dm-subtext" strokeWidth={1.75} />
          )}
          Continue as Demo User
        </button>
      </div>
    </div>
  );
}
