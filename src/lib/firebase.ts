import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';
import type { AppErrorCode } from '../types';

const env = import.meta.env as Record<string, string | undefined>;

const resolvedConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || appletFirebaseConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || appletFirebaseConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || appletFirebaseConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || appletFirebaseConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletFirebaseConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || appletFirebaseConfig.appId,
};

const resolvedDatabaseId =
  env.VITE_FIREBASE_DATABASE_ID || appletFirebaseConfig.firestoreDatabaseId || '(default)';

const requiredKeys: Array<keyof typeof resolvedConfig> = [
  'apiKey',
  'authDomain',
  'projectId',
  'appId',
];

const missingKeys = requiredKeys.filter((k) => !resolvedConfig[k]);

export const firebaseConfigMeta = {
  projectId: resolvedConfig.projectId || '',
  databaseId: resolvedDatabaseId,
  configured: missingKeys.length === 0,
  source: env.VITE_FIREBASE_PROJECT_ID ? 'vite-env' : 'applet-config',
  missingKeys,
};

if (!firebaseConfigMeta.configured) {
  console.error(
    JSON.stringify({
      scope: 'firebase-init',
      code: 'FIREBASE_CONFIGURATION_ERROR',
      missingKeys,
    })
  );
}

const app = getApps().length ? getApp() : initializeApp(resolvedConfig);

export const db =
  resolvedDatabaseId && resolvedDatabaseId !== '(default)'
    ? getFirestore(app, resolvedDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);
if(import.meta.env.DEV && resolvedConfig.projectId==='demo-briefready' && location.hostname==='127.0.0.1'){
  connectAuthEmulator(auth,'http://127.0.0.1:9099');
  connectFirestoreEmulator(db,'127.0.0.1',8088);
}
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SafeDiagnosticMeta {
  code?: AppErrorCode | string;
  path?: string | null;
  operationType?: OperationType | string;
  requestId?: string;
  status?: number;
}

export function logSafeDiagnostic(operation: string, meta: SafeDiagnosticMeta = {}): void {
  console.error(
    JSON.stringify({
      scope: 'briefready-diagnostic',
      operation,
      code: meta.code || undefined,
      operationType: meta.operationType || undefined,
      path: meta.path || undefined,
      requestId: meta.requestId || undefined,
      status: meta.status || undefined,
      signedIn: Boolean(auth.currentUser?.uid),
      projectId: firebaseConfigMeta.projectId || undefined,
      databaseId: firebaseConfigMeta.databaseId || undefined,
    })
  );
}

export interface FirestoreErrorInfo {
  error: string;
  code: AppErrorCode;
  operationType: OperationType;
  path: string | null;
}

export interface ClassifiedError {
  code: AppErrorCode;
  message: string;
  requestId?: string;
}

function extractRawCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

function extractRawMessage(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function classifyAppError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
  operationType?: OperationType
): ClassifiedError {
  if (!error) return { code: 'ANALYSIS_GENERATION_FAILED', message: fallback };

  const rawCode = extractRawCode(error);
  const rawMsg = extractRawMessage(error);
  const requestId =
    typeof error === 'object' && error !== null && 'requestId' in error
      ? String((error as { requestId?: unknown }).requestId || '') || undefined
      : undefined;

  // Unwrap structured JSON thrown by handleFirestoreError
  if (rawMsg.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg) as {
        error?: string;
        code?: AppErrorCode;
        operationType?: OperationType;
        requestId?: string;
      };
      if (parsed?.code && parsed?.error) {
        const inner = classifyAppError(parsed.error, fallback, parsed.operationType || operationType);
        return {
          code: parsed.code || inner.code,
          message: inner.message,
          requestId: parsed.requestId || requestId,
        };
      }
      if (parsed?.error) {
        return classifyAppError(parsed.error, fallback, parsed.operationType || operationType);
      }
    } catch {
      // Not valid JSON, continue classifying raw message
    }
  }

  // Known typed AppErrorCode carried directly on error objects (e.g. AppApiError)
  const knownCodes: AppErrorCode[] = [
    'AUTH_REQUIRED',
    'TOKEN_EXPIRED',
    'PROJECT_ACCESS_DENIED',
    'PROJECT_NOT_FOUND',
    'FIRESTORE_WRITE_DENIED',
    'FIRESTORE_READ_DENIED',
    'FIREBASE_CONFIGURATION_ERROR',
    'SERVER_IAM_ERROR',
    'GEMINI_CONFIGURATION_ERROR',
    'GEMINI_QUOTA_EXCEEDED',
    'ANALYSIS_GENERATION_FAILED',
    'ANALYSIS_SAVE_FAILED',
    'NETWORK_ERROR',
  ];
  if (knownCodes.includes(rawCode as AppErrorCode)) {
    return {
      code: rawCode as AppErrorCode,
      message: rawMsg || fallback,
      requestId,
    };
  }

  // Firebase Auth / Firestore native error codes & messages
  const combined = `${rawCode} ${rawMsg}`;
  if (combined.includes('Quota exceeded')) {
    return {
      code: 'GEMINI_QUOTA_EXCEEDED',
      message: 'Daily database quota has been reached. Quota resets daily at midnight Pacific Time.',
      requestId,
    };
  }
  if (combined.includes('RESOURCE_EXHAUSTED') || combined.includes('quota')) {
    return {
      code: 'GEMINI_QUOTA_EXCEEDED',
      message: 'Service quota exceeded. Please wait a moment and retry.',
      requestId,
    };
  }
  if (
    rawCode === 'permission-denied' ||
    combined.includes('Missing or insufficient permissions') ||
    combined.includes('permission-denied')
  ) {
    const isRead = operationType === OperationType.GET || operationType === OperationType.LIST;
    return {
      code: isRead ? 'FIRESTORE_READ_DENIED' : 'FIRESTORE_WRITE_DENIED',
      message: isRead
        ? 'You do not have permission to read this project record. Confirm you are signed into the account that owns or belongs to this project.'
        : 'You do not have permission to save this project record. Confirm you are signed in and try again.',
      requestId,
    };
  }
  if (rawCode === 'not-found' || combined.includes('No document to update')) {
    return {
      code: 'PROJECT_NOT_FOUND',
      message: 'The requested project record could not be found in the database.',
      requestId,
    };
  }
  if (rawCode === 'unauthenticated' || combined.includes('id-token-expired')) {
    return {
      code: 'TOKEN_EXPIRED',
      message: 'Your session expired. Please sign in again and retry.',
      requestId,
    };
  }
  if (
    rawCode === 'unavailable' ||
    combined.includes('the client is offline') ||
    combined.includes('Failed to fetch') ||
    combined.includes('NetworkError') ||
    combined.includes('network-request-failed')
  ) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the service. Please check your internet connection and retry.',
      requestId,
    };
  }

  return {
    code: 'ANALYSIS_GENERATION_FAILED',
    message: rawMsg.length > 0 && rawMsg.length <= 240 ? rawMsg : fallback,
    requestId,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const classified = classifyAppError(error, 'Database operation failed.', operationType);
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    code: classified.code,
    operationType,
    path,
  };
  logSafeDiagnostic('firestore-operation-failed', {
    code: classified.code,
    operationType,
    path,
  });
  throw new Error(JSON.stringify(errInfo));
}

export function parseFriendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return classifyAppError(error, fallback).message;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code = extractRawCode(error);
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support if this was unexpected.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with uppercase letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in the Firebase Console. Please enable Email/Password under Authentication → Sign-in method, or use Google Sign-In.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before completing this sensitive change.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This password reset link is invalid or has expired. Please request a new reset email.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase sign-in yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/network-request-failed':
      return 'Network error while contacting the authentication service. Please check your connection.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}
