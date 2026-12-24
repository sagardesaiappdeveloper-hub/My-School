import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

export const SCOPES = [
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.file',
];

const SESSION_MODE_KEY = 'mm_session_mode';

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the Drive OAuth access token strictly in memory (never localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

export function savePreferredSessionMode(mode: 'admin' | 'member') {
  try {
    localStorage.setItem(SESSION_MODE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function loadPreferredSessionMode(): 'admin' | 'member' | null {
  try {
    const val = localStorage.getItem(SESSION_MODE_KEY);
    if (val === 'admin' || val === 'member') return val;
    return null;
  } catch {
    return null;
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  try {
    return onAuthStateChanged(
      auth,
      (user: User | null) => {
        if (user) {
          // Restore session immediately using persistent Firebase Auth even if the short-lived
          // Google Drive access token is no longer in memory (Drive token is refreshed only on upload).
          if (!isSigningIn) {
            onAuthSuccess?.(user, cachedAccessToken || '');
          }
        } else {
          cachedAccessToken = null;
          onAuthFailure?.();
        }
      },
      (err) => {
        console.error('Firebase Auth state error:', err);
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    );
  } catch (err) {
    console.error('Firebase Auth init error:', err);
    cachedAccessToken = null;
    onAuthFailure?.();
    return () => undefined;
  }
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get Google access token');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

/**
 * Lazily refreshes the short-lived Google Drive access token ONLY when a user uploads,
 * modifies, or deletes media in Google Drive. Viewing Firestore content never needs this.
 */
export const ensureDriveAccessToken = async (): Promise<string> => {
  if (cachedAccessToken) return cachedAccessToken;
  const result = await googleSignIn();
  return result.accessToken;
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearCachedToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  try {
    localStorage.removeItem(SESSION_MODE_KEY);
  } catch {
    // ignore
  }
};
