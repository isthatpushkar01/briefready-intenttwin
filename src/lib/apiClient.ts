import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth, logSafeDiagnostic } from './firebase';
import type { AppErrorCode } from '../types';

export class AppApiError extends Error {
  status: number;
  code: AppErrorCode;
  requestId?: string;

  constructor(message: string, status: number, code: AppErrorCode, requestId?: string) {
    super(message);
    this.name = 'AppApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function waitForAuthReady(timeoutMs = 5000): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        unsub();
        resolve(auth.currentUser);
      }
    }, timeoutMs);
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        unsub();
        resolve(fbUser);
      }
    });
  });
}

function defaultCodeForStatus(status: number): AppErrorCode {
  if (status === 401) return 'AUTH_REQUIRED';
  if (status === 403) return 'PROJECT_ACCESS_DENIED';
  if (status === 404) return 'PROJECT_NOT_FOUND';
  if (status === 429) return 'GEMINI_QUOTA_EXCEEDED';
  if (status === 503) return 'FIREBASE_CONFIGURATION_ERROR';
  return 'ANALYSIS_GENERATION_FAILED';
}

export async function authenticatedFetch(
  url: string,
  init: RequestInit = {},
  options?: { allowTokenRetry?: boolean }
): Promise<Response> {
  const user = await waitForAuthReady();
  if (!user) {
    throw new AppApiError(
      'Please sign in to continue.',
      401,
      'AUTH_REQUIRED'
    );
  }

  const execute = async (forceRefresh: boolean): Promise<Response> => {
    const token = await user.getIdToken(forceRefresh);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return fetch(url, { ...init, headers });
  };

  let res: Response;
  try {
    res = await execute(false);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    logSafeDiagnostic('api-network-failure', { code: 'NETWORK_ERROR', path: url });
    throw new AppApiError(
      'Unable to reach the server. Please check your internet connection and retry.',
      0,
      'NETWORK_ERROR'
    );
  }

  // On 401, force-refresh the Firebase ID token ONCE and retry ONCE. Never retry 403.
  const canRetry = options?.allowTokenRetry !== false && res.status === 401;
  if (canRetry) {
    try {
      res = await execute(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new AppApiError(
        'Your session could not be refreshed. Please sign in again.',
        401,
        'TOKEN_EXPIRED'
      );
    }
  }

  return res;
}

export async function parseApiErrorResponse(
  res: Response,
  fallback: string
): Promise<AppApiError> {
  const data = (await res.json().catch(() => ({}))) as {
    error?: unknown;
    code?: unknown;
    requestId?: unknown;
  };
  const message =
    typeof data?.error === 'string' && data.error.trim() ? data.error.trim() : fallback;
  const code =
    typeof data?.code === 'string' && data.code.trim()
      ? (data.code.trim() as AppErrorCode)
      : defaultCodeForStatus(res.status);
  const requestId = typeof data?.requestId === 'string' ? data.requestId : undefined;

  logSafeDiagnostic('api-response-error', {
    code,
    path: res.url ? new URL(res.url, window.location.origin).pathname : undefined,
    status: res.status,
    requestId,
  });

  return new AppApiError(message, res.status, code, requestId);
}
