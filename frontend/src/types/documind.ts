export type ThemeMode = 'light' | 'system' | 'dark';

export interface HealthStatus {
  status: string;
  model_initialized: boolean;
  device: string;
  ocr_configured: boolean;
  model_name: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface DocumentUploadResponse {
  document_id: string;
  filename: string;
  status: string;
  page_count: number;
  ocr_word_count: number;
  average_ocr_confidence: number;
  file_size_bytes: number;
  mime_type: string;
  expires_at: string;
  ocr_preview_words: string[];
}

export interface QuestionRequest {
  document_id: string;
  question: string;
}

export interface QuestionResponse {
  document_id: string;
  question: string;
  answer: string;
  span_score: number;
  document_type: string;
  ocr_word_count: number;
  ocr_page_count: number;
  average_ocr_confidence: number;
  model_name: string;
}

export interface ApiError {
  detail: string;
  error_code: string;
  status_code: number;
}

export type LoadingStage = 'idle' | 'uploading' | 'ocr' | 'inference';

export interface WorkspaceError {
  kind: 'upload' | 'ocr' | 'inference' | 'expired' | 'network' | 'auth';
  code?: string;
  message: string;
}

export interface QAMessage {
  id: string;
  question: string;
  response?: QuestionResponse;
  error?: WorkspaceError;
  createdAt: string;
}

export interface DocSession {
  id: string;
  title: string;
  createdAt: string;
  document?: DocumentUploadResponse;
  previewUrl?: string;
  messages: QAMessage[];
}
