import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthModal } from '../components/auth/AuthModal';
import { AuthProvider, useAuth } from '../context/AuthContext';
import * as api from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    login: vi.fn(),
    register: vi.fn(),
    demoLogin: vi.fn(),
    getMe: vi.fn().mockRejectedValue(new Error('No token')),
  };
});

function AuthHarness() {
  const { user, openAuthModal, logout } = useAuth();
  return (
    <div>
      <button type="button" onClick={() => openAuthModal('signin')}>
        Open Auth
      </button>
      {user ? (
        <div>
          <span data-testid="signed-in-user">{user.name}</span>
          <button type="button" onClick={logout}>
            Sign Out
          </button>
        </div>
      ) : (
        <span data-testid="signed-out">Guest</span>
      )}
      <AuthModal />
    </div>
  );
}

describe('AuthModal & Auth Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('validates email/password and signs in via email & password', async () => {
    const mockedLogin = vi.mocked(api.login);
    mockedLogin.mockResolvedValueOnce({
      access_token: 'jwt-123',
      token_type: 'bearer',
      expires_in: 86400,
      user: {
        id: 'u1',
        name: 'Alex Morgan',
        email: 'alex@documind.ai',
        role: 'user',
        created_at: '2026-12-16T00:00:00Z',
      },
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText('Open Auth'));
    expect(screen.getByText('Sign in or create an account')).toBeInTheDocument();

    // Invalid email validation
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'invalid-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    // Valid credentials
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'alex@documind.ai' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.getByTestId('signed-in-user')).toHaveTextContent('Alex Morgan');
    });
  });

  it('supports one-click Demo User login and sign out', async () => {
    const mockedDemo = vi.mocked(api.demoLogin);
    mockedDemo.mockResolvedValueOnce({
      access_token: 'demo-jwt',
      token_type: 'bearer',
      expires_in: 86400,
      user: {
        id: 'demo-1',
        name: 'Demo User',
        email: 'demo@documind.ai',
        role: 'demo',
        created_at: '2026-12-16T00:00:00Z',
      },
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText('Open Auth'));
    fireEvent.click(screen.getByRole('button', { name: /Continue as Demo User/i }));

    await waitFor(() => {
      expect(screen.getByTestId('signed-in-user')).toHaveTextContent('Demo User');
    });

    fireEvent.click(screen.getByText('Sign Out'));
    expect(screen.getByTestId('signed-out')).toBeInTheDocument();
  });

  it('supports password visibility toggle and registration confirmation validation', async () => {
    const mockedRegister = vi.mocked(api.register);
    mockedRegister.mockResolvedValueOnce({
      access_token: 'reg-jwt',
      token_type: 'bearer',
      expires_in: 86400,
      user: {
        id: 'u2',
        name: 'Jane Doe',
        email: 'jane@documind.ai',
        role: 'user',
        created_at: '2026-12-16T00:00:00Z',
      },
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText('Open Auth'));
    fireEvent.click(screen.getByRole('tab', { name: 'Create Account' }));

    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByLabelText('Show password'));
    expect(passwordInput.type).toBe('text');

    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Jane Doe' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'jane@documind.ai' },
    });
    fireEvent.change(passwordInput, { target: { value: 'strongpass123' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'mismatch123' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i);

    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'strongpass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(screen.getByTestId('signed-in-user')).toHaveTextContent('Jane Doe');
    });
  });
});
