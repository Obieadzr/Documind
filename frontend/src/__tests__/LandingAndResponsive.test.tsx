import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppContent } from '../App';
import { AuthProvider } from '../context/AuthContext';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    getHealth: vi.fn().mockResolvedValue({
      status: 'ok',
      model_initialized: true,
      device: 'cuda',
      ocr_configured: true,
      model_name: 'LayoutLMv3-Phase4',
    }),
    getMe: vi.fn().mockRejectedValue(new Error('No token')),
    uploadDocument: vi.fn().mockResolvedValue({
      document_id: 'doc-resp',
      filename: 'responsive_doc.png',
      status: 'ready',
      page_count: 1,
      ocr_word_count: 110,
      average_ocr_confidence: 0.95,
      file_size_bytes: 40960,
      mime_type: 'image/png',
      expires_at: '2026-12-16T11:00:00Z',
      ocr_preview_words: ['Sample'],
    }),
  };
});

describe('Landing Page & Responsive Workspace Layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders Kosmo-inspired landing page, theme toggle, and interactive sample tabs', async () => {
    render(
      <AuthProvider>
        <AppContent initialRoute="landing" />
      </AuthProvider>,
    );

    expect(
      screen.getByText(/Stop reading pages manually\./i),
    ).toBeInTheDocument();
    expect(await screen.findByText(/API Online/i)).toBeInTheDocument();

    // Theme switcher: dark -> light -> system
    fireEvent.click(screen.getAllByLabelText('Dark theme')[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('documind-theme')).toBe('dark');

    fireEvent.click(screen.getAllByLabelText('Light theme')[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('documind-theme')).toBe('light');

    fireEvent.click(screen.getAllByLabelText('System theme')[0]);
    expect(localStorage.getItem('documind-theme')).toBe('system');

    // Navbar & Footer links
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(nav).toHaveTextContent('How it Works');
    expect(nav).toHaveTextContent('Architecture');
    expect(nav).toHaveTextContent('Docs');
    expect(screen.getByRole('link', { name: /GitHub Repository/i })).toHaveAttribute(
      'href',
      'https://github.com/Obieadzr/Documind',
    );

    // Interactive "See it work" static preview tabs + multi-question switching
    expect(
      screen.getByText(/Sample Run \(Static Preview\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText('$3,290.00', { selector: 'p' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Healthcare Form' }));
    expect(
      screen.getByText('Thoracic CT w/ Contrast', { selector: 'p' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Tax Document' }));
    expect(screen.getByText('$21,320.00', { selector: 'p' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Q2: Employer EIN/i }));
    expect(screen.getByText('94-3829104', { selector: 'p' })).toBeInTheDocument();
  });

  it('renders responsive workspace layout with mobile view toggle and collapsible sidebar', async () => {
    render(
      <AuthProvider>
        <AppContent initialRoute="workspace" />
      </AuthProvider>,
    );

    // Collapse desktop sidebar
    const collapseBtn = screen.getByLabelText('Collapse sidebar');
    fireEvent.click(collapseBtn);
    expect(screen.getByLabelText('Expand sidebar')).toBeInTheDocument();

    // Upload document to reveal split desktop / tabbed mobile layout
    const fileInput = screen.getByTestId('document-file-input');
    fireEvent.change(fileInput, {
      target: {
        files: [new File(['png'], 'responsive_doc.png', { type: 'image/png' })],
      },
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Document preview')).toBeInTheDocument();
      expect(screen.getByLabelText('Question and answer thread')).toBeInTheDocument();
    });

    // Verify responsive grid classes and mobile Chat/Document tabs
    const previewSection = screen.getByLabelText('Document preview');
    const chatSection = screen.getByLabelText('Question and answer thread');
    expect(previewSection).toHaveClass('lg:col-span-5');
    expect(chatSection).toHaveClass('lg:col-span-7');

    const docTab = screen.getByRole('tab', { name: 'Document' });
    const chatTab = screen.getByRole('tab', { name: 'Chat' });
    expect(chatTab).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(docTab);
    expect(docTab).toHaveAttribute('aria-selected', 'true');
  });
});
