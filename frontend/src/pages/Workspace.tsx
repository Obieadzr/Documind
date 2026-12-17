import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  CheckCircle2,
  Eraser,
  FileText,
  Layers,
  LogIn,
  Menu,
  MessageSquare,
  ScanText,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ApiClientError,
  askQuestion,
  deleteDocument,
  getDocumentImageUrl,
  SUPPORTED_EXTENSIONS,
  uploadDocument,
  validateDocumentFile,
} from '../services/api';
import type {
  DocSession,
  LoadingStage,
  QAMessage,
  ThemeMode,
  WorkspaceError,
} from '../types/documind';
import { DocuMindLogo } from '../components/common/DocuMindLogo';
import { AnswerPanel } from '../components/workspace/AnswerPanel';
import { DocumentUploader } from '../components/workspace/DocumentUploader';
import { DocumentViewer } from '../components/workspace/DocumentViewer';
import { ErrorMessage } from '../components/workspace/ErrorMessage';
import { LoadingState } from '../components/workspace/LoadingState';
import { QuestionInput } from '../components/workspace/QuestionInput';
import { Sidebar } from '../components/workspace/Sidebar';

interface WorkspaceProps {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onGoHome: () => void;
}

function createEmptySession(index: number): DocSession {
  return {
    id: `session-${Date.now()}-${index}`,
    title: 'New session',
    createdAt: new Date().toISOString(),
    messages: [],
  };
}

export function Workspace({ theme, onThemeChange, onGoHome }: WorkspaceProps) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [sessions, setSessions] = useState<DocSession[]>(() => [createEmptySession(1)]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => '');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'document'>('chat');

  const [loadingStage, setLoadingStage] = useState<LoadingStage>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [pendingFile, setPendingFile] = useState<{ name: string; size: number } | null>(
    null,
  );
  const [workspaceError, setWorkspaceError] = useState<WorkspaceError | null>(null);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const threadEndRef = useRef<HTMLDivElement>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const resolvedActiveId = activeSessionId || sessions[0].id;
  const activeSession =
    sessions.find((s) => s.id === resolvedActiveId) ?? sessions[0];

  useEffect(() => {
    if (!activeSessionId && sessions[0]) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function updateSession(sessionId: string, updater: (prev: DocSession) => DocSession) {
    setSessions((prev) =>
      prev.map((session) => (session.id === sessionId ? updater(session) : session)),
    );
  }

  function handleNewSession() {
    const next = createEmptySession(sessions.length + 1);
    setSessions((prev) => [next, ...prev]);
    setActiveSessionId(next.id);
    setWorkspaceError(null);
    setPendingFile(null);
    setSelectedMessageId(null);
    setMobileTab('chat');
  }

  function handleSelectSession(sessionId: string) {
    setActiveSessionId(sessionId);
    setWorkspaceError(null);
    setSelectedMessageId(null);
  }

  function handleClearConversation() {
    updateSession(activeSession.id, (prev) => ({
      ...prev,
      messages: [],
    }));
    setSelectedMessageId(null);
    setWorkspaceError(null);
  }

  async function handleFileUpload(file: File) {
    const validationErr = validateDocumentFile(file);
    if (validationErr) {
      setWorkspaceError({
        kind: 'upload',
        code: 'VALIDATION_ERROR',
        message: validationErr,
      });
      return;
    }

    const targetSessionId = activeSession.id;
    const previousDocId = activeSession.document?.document_id;
    const previousPreviewUrl = activeSession.previewUrl;

    setWorkspaceError(null);
    setPendingFile({ name: file.name, size: file.size });
    setUploadProgress(0);
    setLoadingStage('uploading');

    try {
      const uploaded = await uploadDocument(
        file,
        (pct) => setUploadProgress(pct),
        () => setLoadingStage('ocr'),
      );

      if (previousDocId && previousDocId !== uploaded.document_id) {
        void deleteDocument(previousDocId);
      }
      if (previousPreviewUrl && previousPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previousPreviewUrl);
      }

      const localUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(localUrl);

      updateSession(targetSessionId, (prev) => ({
        ...prev,
        title: uploaded.filename,
        document: uploaded,
        previewUrl: localUrl || getDocumentImageUrl(uploaded.document_id),
        messages: [],
      }));
      setSelectedMessageId(null);
      setPendingFile(null);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const lowerCode = err.errorCode.toLowerCase();
        const kind: WorkspaceError['kind'] =
          err.status === 0
            ? 'network'
            : err.status === 401
              ? 'auth'
              : lowerCode.includes('ocr')
                ? 'ocr'
                : 'upload';
        setWorkspaceError({
          kind,
          code: err.errorCode,
          message: err.message,
        });
      } else {
        setWorkspaceError({
          kind: 'upload',
          message: 'Failed to upload and process the document.',
        });
      }
    } finally {
      setLoadingStage('idle');
      setUploadProgress(0);
    }
  }

  function handleClearDocument() {
    const docId = activeSession.document?.document_id;
    const previewUrl = activeSession.previewUrl;
    if (docId) {
      void deleteDocument(docId);
    }
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    updateSession(activeSession.id, (prev) => ({
      ...prev,
      title: 'New session',
      document: undefined,
      previewUrl: undefined,
      messages: [],
    }));
    setWorkspaceError(null);
    setPendingFile(null);
    setSelectedMessageId(null);
    setMobileTab('chat');
  }

  function triggerReplaceFilePicker() {
    replaceInputRef.current?.click();
  }

  function handleReplaceInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileUpload(file);
    }
    e.target.value = '';
  }

  async function handleAskQuestion(question: string) {
    const doc = activeSession.document;
    const trimmed = question.trim();
    if (!doc || !trimmed || loadingStage !== 'idle') return;

    const targetSessionId = activeSession.id;
    const msgId = `qa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setWorkspaceError(null);
    setLoadingStage('inference');

    try {
      const response = await askQuestion(doc.document_id, trimmed);
      const newMessage: QAMessage = {
        id: msgId,
        question: trimmed,
        response,
        createdAt: new Date().toISOString(),
      };
      updateSession(targetSessionId, (prev) => ({
        ...prev,
        messages: [...prev.messages, newMessage],
      }));
      setSelectedMessageId(msgId);
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } catch (err) {
      let qaError: WorkspaceError;
      if (err instanceof ApiClientError) {
        if (err.isSessionExpired) {
          qaError = {
            kind: 'expired',
            code: err.errorCode,
            message:
              err.message ||
              'This document session has expired on the server. Please re-upload the document to continue.',
          };
        } else if (err.status === 0) {
          qaError = {
            kind: 'network',
            code: err.errorCode,
            message: err.message,
          };
        } else if (err.status === 401) {
          qaError = {
            kind: 'auth',
            code: err.errorCode,
            message: err.message,
          };
        } else {
          qaError = {
            kind: 'inference',
            code: err.errorCode,
            message: err.message,
          };
        }
      } else {
        qaError = {
          kind: 'inference',
          message: 'Unable to complete LayoutLMv3 question answering.',
        };
      }

      const failedMessage: QAMessage = {
        id: msgId,
        question: trimmed,
        error: qaError,
        createdAt: new Date().toISOString(),
      };
      updateSession(targetSessionId, (prev) => ({
        ...prev,
        messages: [...prev.messages, failedMessage],
      }));
      setWorkspaceError(qaError);
    } finally {
      setLoadingStage('idle');
    }
  }

  function jumpToMessage(messageId: string) {
    setSelectedMessageId(messageId);
    messageRefs.current[messageId]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }

  const hasDocument = Boolean(activeSession.document);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-dm-bg text-dm-text">
      <input
        ref={replaceInputRef}
        type="file"
        accept={SUPPORTED_EXTENSIONS.join(',')}
        onChange={handleReplaceInputChange}
        className="hidden"
        data-testid="workspace-replace-input"
        aria-label="Replace document image"
      />

      <Sidebar
        sessions={sessions}
        activeSessionId={activeSession.id}
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        theme={theme}
        onThemeChange={onThemeChange}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onNewSession={handleNewSession}
        onSelectSession={handleSelectSession}
        onGoHome={onGoHome}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Workspace Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-dm-border bg-dm-bg px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open sidebar"
              title="Open sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dm-border bg-dm-surface text-dm-text transition-colors hover:bg-dm-hover lg:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.6} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[13px] font-semibold text-dm-text sm:text-[14px]">
                  {activeSession.document?.filename || 'Document QA Workspace'}
                </h1>
                {activeSession.document && (
                  <span className="hidden items-center gap-1 rounded-full bg-dm-success/10 px-2 py-0.5 text-[10px] font-medium text-dm-success sm:inline-flex">
                    <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                    OCR Cached
                  </span>
                )}
              </div>
              {activeSession.document && (
                <p className="text-[11px] text-dm-subtext">
                  {activeSession.messages.length}{' '}
                  {activeSession.messages.length === 1 ? 'question' : 'questions'} in
                  session
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {hasDocument && activeSession.messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearConversation}
                aria-label="Clear conversation"
                title="Clear conversation history"
                className="hidden items-center gap-1.5 rounded-full border border-dm-border bg-dm-surface px-2.5 py-1 text-[11px] font-medium text-dm-secondary transition-colors hover:border-dm-border-strong hover:bg-dm-hover hover:text-dm-text sm:inline-flex"
              >
                <Eraser className="h-3 w-3" strokeWidth={1.6} />
                Clear chat
              </button>
            )}

            {hasDocument && (
              <div
                role="tablist"
                aria-label="Workspace view switcher"
                className="inline-flex rounded-full border border-dm-border bg-dm-surface p-0.5 lg:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === 'chat'}
                  onClick={() => setMobileTab('chat')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    mobileTab === 'chat'
                      ? 'bg-dm-elevated text-dm-text ring-1 ring-dm-border'
                      : 'text-dm-subtext hover:text-dm-text'
                  }`}
                >
                  <MessageSquare className="h-3 w-3" strokeWidth={1.6} />
                  Chat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === 'document'}
                  onClick={() => setMobileTab('document')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    mobileTab === 'document'
                      ? 'bg-dm-elevated text-dm-text ring-1 ring-dm-border'
                      : 'text-dm-subtext hover:text-dm-text'
                  }`}
                >
                  <FileText className="h-3 w-3" strokeWidth={1.6} />
                  Document
                </button>
              </div>
            )}

            {isAuthenticated && user ? (
              <button
                type="button"
                onClick={() => openAuthModal('signin')}
                aria-label={`Account: ${user.name}`}
                title={`Signed in as ${user.email}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-dm-border bg-dm-surface px-2 py-1 text-[11px] font-medium text-dm-text transition-colors hover:bg-dm-hover sm:px-2.5"
              >
                <User className="h-3.5 w-3.5 text-dm-brand" strokeWidth={1.75} />
                <span className="hidden max-w-[96px] truncate sm:inline">{user.name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('signin')}
                aria-label="Sign in"
                title="Sign in"
                className="inline-flex items-center gap-1.5 rounded-full border border-dm-border bg-dm-surface px-2.5 py-1 text-[11px] font-medium text-dm-text transition-colors hover:bg-dm-hover sm:px-3"
              >
                <LogIn className="h-3.5 w-3.5 text-dm-secondary" strokeWidth={1.6} />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            )}
          </div>
        </header>

        {/* Perplexity + Zapier Empty State */}
        {!hasDocument ? (
          <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 sm:px-6">
            <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-5">
              <div className="flex flex-col items-center text-center">
                <DocuMindLogo showWordmark={false} className="mb-3" />
                <h2 className="text-[24px] font-medium leading-[1.2] tracking-[-0.02em] text-dm-text sm:text-[28px]">
                  What do you want to know?
                </h2>
              </div>

              {workspaceError && (
                <div className="w-full">
                  <ErrorMessage
                    error={workspaceError}
                    onDismiss={() => setWorkspaceError(null)}
                  />
                </div>
              )}

              {/* Perplexity-centered composer */}
              <div className="w-full">
                <QuestionInput
                  document={undefined}
                  loadingStage={loadingStage}
                  hasMessages={false}
                  onSubmitQuestion={handleAskQuestion}
                  onAttachClick={triggerReplaceFilePicker}
                />
              </div>

              {/* Compact drag-and-drop uploader */}
              <DocumentUploader
                compact
                loadingStage={loadingStage}
                uploadProgress={uploadProgress}
                selectedFile={pendingFile}
                onFileSelect={handleFileUpload}
                onClearSelection={() => setPendingFile(null)}
              />

              {/* Perplexity + Zapier 2-card workflow strip */}
              <div className="grid w-full gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-dm-brand/25 bg-dm-brand/10 p-3.5">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-dm-text">
                    <ScanText className="h-3.5 w-3.5 text-dm-brand" strokeWidth={1.75} />
                    <span>1. Single-pass Azure OCR</span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-dm-secondary">
                    Words and 2D bounding boxes are extracted once per upload and cached
                    for your session.
                  </p>
                </div>

                <div className="rounded-xl border border-dm-border bg-dm-surface p-3.5">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-dm-text">
                    <Layers className="h-3.5 w-3.5 text-dm-brand" strokeWidth={1.75} />
                    <span>2. LayoutLMv3 Multi-Q&amp;A</span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-dm-secondary">
                    Ask follow-up questions with span score transparency and instant
                    document zoom.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-3 sm:p-4 lg:grid-cols-12">
            {/* Document Preview Pane */}
            <section
              aria-label="Document preview"
              className={`min-h-0 lg:col-span-5 lg:block ${
                mobileTab === 'document' ? 'block h-full' : 'hidden'
              }`}
            >
              <DocumentViewer
                document={activeSession.document!}
                previewUrl={
                  activeSession.previewUrl ||
                  getDocumentImageUrl(activeSession.document!.document_id)
                }
                loadingStage={loadingStage}
                onReplaceClick={triggerReplaceFilePicker}
                onClearDocument={handleClearDocument}
              />
            </section>

            {/* QA Conversation Pane */}
            <section
              aria-label="Question and answer thread"
              className={`flex min-h-0 flex-col lg:col-span-7 lg:flex ${
                mobileTab === 'chat' ? 'flex h-full' : 'hidden'
              }`}
            >
              {activeSession.messages.length > 0 && (
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-dm-border pb-2.5">
                  <div
                    data-testid="question-history-list"
                    className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto"
                  >
                    <span className="shrink-0 text-[11px] font-medium text-dm-subtext">
                      History ({activeSession.messages.length}):
                    </span>
                    {activeSession.messages.map((msg, idx) => (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => jumpToMessage(msg.id)}
                        className={`max-w-[200px] shrink-0 truncate rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                          selectedMessageId === msg.id
                            ? 'border-dm-brand/50 bg-dm-brand/10 font-medium text-dm-text'
                            : 'border-dm-border bg-dm-surface text-dm-secondary hover:text-dm-text'
                        }`}
                        title={msg.question}
                      >
                        {idx + 1}. {msg.question}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleClearConversation}
                    className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-dm-subtext transition-colors hover:bg-dm-hover hover:text-dm-text sm:hidden"
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto pr-1 pb-4">
                <div className="mx-auto flex w-full max-w-3xl flex-col space-y-6">
                  {workspaceError && (
                    <ErrorMessage
                      error={workspaceError}
                      onDismiss={() => setWorkspaceError(null)}
                      onReupload={
                        workspaceError.kind === 'expired'
                          ? triggerReplaceFilePicker
                          : undefined
                      }
                    />
                  )}

                  {activeSession.messages.length === 0 && loadingStage === 'idle' && (
                    <div className="flex min-h-[160px] flex-col items-center justify-center rounded-xl border border-dashed border-dm-border bg-dm-surface/40 p-6 text-center">
                      <p className="text-[14px] font-medium text-dm-text">
                        OCR cached and ready for questions
                      </p>
                      <p className="mt-1 max-w-md text-[12px] leading-relaxed text-dm-secondary">
                        Ask a question below or pick a starter prompt. Multiple follow-up
                        questions reuse the cached OCR tokens without re-scanning.
                      </p>
                    </div>
                  )}

                  {activeSession.messages.map((msg) => (
                    <div
                      key={msg.id}
                      ref={(el) => {
                        messageRefs.current[msg.id] = el;
                      }}
                    >
                      <AnswerPanel
                        message={msg}
                        ocrPreviewWords={activeSession.document?.ocr_preview_words}
                        isSelected={selectedMessageId === msg.id}
                        onSelect={() => setSelectedMessageId(msg.id)}
                        onReuploadRequest={triggerReplaceFilePicker}
                      />
                    </div>
                  ))}

                  {loadingStage !== 'idle' && (
                    <LoadingState stage={loadingStage} uploadProgress={uploadProgress} />
                  )}

                  <div ref={threadEndRef} />
                </div>
              </div>

              <div className="mx-auto w-full max-w-3xl pt-2">
                <QuestionInput
                  document={activeSession.document}
                  loadingStage={loadingStage}
                  hasMessages={activeSession.messages.length > 0}
                  onSubmitQuestion={handleAskQuestion}
                  onAttachClick={triggerReplaceFilePicker}
                />
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
