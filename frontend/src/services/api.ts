import type {
  ApiError,
  AuthResponse,
  AuthUser,
  DocumentUploadResponse,
  HealthStatus,
  LoginPayload,
  QuestionResponse,
  RegisterPayload,
} from '../types/documind';

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const AUTH_TOKEN_KEY = 'documind-auth-token';

export const SUPPORTED_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.tif',
  '.tiff',
  '.bmp',
] as const;

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export class ApiClientError extends Error {
  status: number;
  errorCode: string;
  isSessionExpired: boolean;

  constructor(status: number, errorCode: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errorCode = errorCode;
    this.isSessionExpired =
      status === 404 ||
      status === 410 ||
      errorCode.toLowerCase().includes('expired') ||
      errorCode.toLowerCase().includes('not_found');
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function validateDocumentFile(file: File): string | null {
  const name = file.name.toLowerCase();
  const hasValidExt = SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext));
  if (!hasValidExt) {
    return `Unsupported file type. Allowed formats: ${SUPPORTED_EXTENSIONS.join(', ')}`;
  }
  if (file.size <= 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File exceeds the 15 MB limit (${formatFileSize(file.size)}).`;
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const COLD_START_RETRY_DELAYS_MS = [2500, 3500, 5000, 6000, 8000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseErrorResponse(res: Response): Promise<ApiClientError> {
  try {
    const data = (await res.json()) as Omit<Partial<ApiError>, 'detail'> & {
      detail?: string | Array<{ msg?: string }>;
      error?: string;
    };
    let message = `Request failed (${res.status})`;
    if (typeof data.detail === 'string') {
      message = data.detail;
    } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
      message = data.detail[0].msg;
    } else if (typeof data.error === 'string') {
      message = data.error;
    }
    const code = data.error_code || `HTTP_${res.status}`;
    return new ApiClientError(res.status, code, message);
  } catch {
    return new ApiClientError(
      res.status,
      `HTTP_${res.status}`,
      res.statusText || `Request failed with status ${res.status}`,
    );
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  for (let attempt = 0; attempt <= COLD_START_RETRY_DELAYS_MS.length; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
      });
    } catch {
      throw new ApiClientError(
        0,
        'NETWORK_ERROR',
        'Unable to reach the DocuMind API server. Please ensure the backend is running.',
      );
    }

    if (res.status === 503 && attempt < COLD_START_RETRY_DELAYS_MS.length) {
      await sleep(COLD_START_RETRY_DELAYS_MS[attempt]);
      continue;
    }

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as T;
  }

  throw new ApiClientError(
    503,
    'SERVICE_UNAVAILABLE',
    'The DocuMind server is waking up. Please try again in a few seconds.',
  );
}

export async function getHealth(): Promise<HealthStatus> {
  return requestJson<HealthStatus>('/health');
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  const data = await requestJson<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.access_token);
  return data;
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const data = await requestJson<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.access_token);
  return data;
}

export async function demoLogin(): Promise<AuthResponse> {
  const data = await requestJson<AuthResponse>('/auth/demo', {
    method: 'POST',
  });
  setAuthToken(data.access_token);
  return data;
}

export async function getMe(): Promise<AuthUser> {
  return requestJson<AuthUser>('/auth/me');
}

function uploadOnce(
  file: File,
  onProgress?: (percent: number) => void,
  onUploadComplete?: () => void,
): Promise<DocumentUploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/documents/upload`);

    const token = getAuthToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.upload.onload = () => {
      onProgress?.(100);
      onUploadComplete?.();
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as DocumentUploadResponse);
        } else {
          const detail =
            typeof parsed.detail === 'string'
              ? parsed.detail
              : typeof parsed.error === 'string'
                ? parsed.error
                : `Upload failed (${xhr.status})`;
          const errorCode = parsed.error_code || `HTTP_${xhr.status}`;
          reject(new ApiClientError(xhr.status, errorCode, detail));
        }
      } catch {
        reject(
          new ApiClientError(
            xhr.status || 500,
            'INVALID_RESPONSE',
            'Unexpected response received from upload endpoint.',
          ),
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiClientError(
          0,
          'NETWORK_ERROR',
          'Network error during document upload. Please check your connection.',
        ),
      );
    };

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}

export async function uploadDocument(
  file: File,
  onProgress?: (percent: number) => void,
  onUploadComplete?: () => void,
): Promise<DocumentUploadResponse> {
  for (let attempt = 0; attempt <= COLD_START_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await uploadOnce(file, onProgress, onUploadComplete);
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        err.status === 503 &&
        attempt < COLD_START_RETRY_DELAYS_MS.length
      ) {
        onProgress?.(0);
        await sleep(COLD_START_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw err;
    }
  }

  throw new ApiClientError(
    503,
    'SERVICE_UNAVAILABLE',
    'The DocuMind server is waking up. Please try again in a few seconds.',
  );
}

export async function askQuestion(
  documentId: string,
  question: string,
): Promise<QuestionResponse> {
  return requestJson<QuestionResponse>('/questions/ask', {
    method: 'POST',
    body: JSON.stringify({
      document_id: documentId,
      question,
    }),
  });
}

export async function deleteDocument(documentId: string): Promise<void> {
  const token = getAuthToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  try {
    const res = await fetch(`${API_BASE_URL}/documents/${encodeURIComponent(documentId)}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok && res.status !== 404 && res.status !== 405) {
      throw await parseErrorResponse(res);
    }
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    // Ignore network errors on best-effort document cleanup
  }
}

export function getDocumentImageUrl(documentId: string): string {
  return `${API_BASE_URL}/documents/${encodeURIComponent(documentId)}/image`;
}
