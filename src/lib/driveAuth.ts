export const GOOGLE_CLIENT_ID =
  '160281136952-k8vg78gukv4i8ntqnbl05jghrlveusm2.apps.googleusercontent.com';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export interface GoogleDriveUser {
  displayName: string;
  email: string | null;
  photoURL?: string | null;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface GisErrorResponse {
  type?: string;
  message?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: GisErrorResponse) => void;
          }) => GisTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

// Strict in-memory token cache (never written to localStorage, sessionStorage, or cookies)
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;
let tokenClient: GisTokenClient | null = null;
let gisLoadPromise: Promise<void> | null = null;

let pendingSignIn: {
  resolve: (result: { user: GoogleDriveUser; accessToken: string }) => void;
  reject: (err: Error) => void;
} | null = null;

const fetchDriveUserProfile = async (accessToken: string): Promise<GoogleDriveUser> => {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.ok) {
      const data = await res.json();
      const u = data?.user;
      if (u) {
        return {
          displayName: u.displayName || u.emailAddress || 'My Ledger',
          email: u.emailAddress || null,
          photoURL: u.photoLink || null,
        };
      }
    }
  } catch {
    // Fallback gracefully if profile metadata is unavailable
  }
  return {
    displayName: 'My Ledger',
    email: null,
    photoURL: null,
  };
};

const handleTokenResponse = async (response: GisTokenResponse) => {
  const active = pendingSignIn;
  pendingSignIn = null;
  if (!active) return;

  if (response.error || !response.access_token) {
    const message =
      response.error === 'access_denied'
        ? 'Google Drive permission was denied. Please grant access to continue.'
        : response.error_description || 'Could not obtain Google Drive access token. Please try again.';
    active.reject(new Error(message));
    return;
  }

  const accessToken = response.access_token;
  cachedAccessToken = accessToken;
  const expiresInSec = Number(response.expires_in) || 3500;
  tokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 60) * 1000;

  const user = await fetchDriveUserProfile(accessToken);
  active.resolve({ user, accessToken });
};

const handleTokenError = (error: GisErrorResponse) => {
  const active = pendingSignIn;
  pendingSignIn = null;
  if (!active) return;

  if (error?.type === 'popup_closed') {
    active.reject(new Error('Sign-in popup was closed before completing. Please try again.'));
    return;
  }
  if (error?.type === 'popup_failed_to_open') {
    active.reject(
      new Error('Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.')
    );
    return;
  }
  active.reject(new Error(error?.message || 'Google Sign-In failed. Please try again.'));
};

const ensureTokenClient = (): GisTokenClient | null => {
  if (tokenClient) return tokenClient;
  const initFn = window.google?.accounts?.oauth2?.initTokenClient;
  if (!initFn) return null;

  tokenClient = initFn({
    client_id: GOOGLE_CLIENT_ID,
    scope: DRIVE_SCOPES.join(' '),
    callback: (response) => {
      void handleTokenResponse(response);
    },
    error_callback: handleTokenError,
  });
  return tokenClient;
};

export const loadGisScript = (): Promise<void> => {
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    ensureTokenClient();
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_SRC}"]`
    );

    const onReady = () => {
      ensureTokenClient();
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
      } else {
        gisLoadPromise = null;
        reject(new Error('Google Identity Services loaded without OAuth support.'));
      }
    };

    const onError = () => {
      gisLoadPromise = null;
      reject(new Error('Unable to load Google Sign-In script. Check your internet connection.'));
    };

    if (existing) {
      // Wait briefly if already loading via index.html <script async defer>
      const start = Date.now();
      const poll = () => {
        if (window.google?.accounts?.oauth2?.initTokenClient) {
          onReady();
          return;
        }
        if (Date.now() - start > 10000) {
          onError();
          return;
        }
        window.setTimeout(poll, 50);
      };
      existing.addEventListener('load', onReady, { once: true });
      existing.addEventListener('error', onError, { once: true });
      poll();
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = onReady;
    script.onerror = onError;
    document.head.appendChild(script);
  });

  return gisLoadPromise;
};

export const initAuth = (
  _onAuthSuccess?: (user: GoogleDriveUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  let cancelled = false;
  // Preload Google Identity Services immediately so the Sign-In button click
  // triggers requestAccessToken synchronously (critical for Safari iOS/iPadOS popups).
  void loadGisScript().catch(() => {
    // Error will be surfaced cleanly if the user clicks Sign In while offline
  });

  if (!cancelled) {
    onAuthFailure?.();
  }

  return () => {
    cancelled = true;
  };
};

export const googleSignIn = (): Promise<{ user: GoogleDriveUser; accessToken: string }> => {
  // Reject any stale pending request cleanly
  if (pendingSignIn) {
    pendingSignIn.reject(new Error('Sign-in cancelled.'));
    pendingSignIn = null;
  }

  const client = ensureTokenClient();
  if (client) {
    // Trigger popup synchronously inside the user gesture for Safari iOS/iPadOS & Android compatibility
    return new Promise<{ user: GoogleDriveUser; accessToken: string }>((resolve, reject) => {
      pendingSignIn = { resolve, reject };
      try {
        client.requestAccessToken({ prompt: 'select_account' });
      } catch (err) {
        pendingSignIn = null;
        reject(
          err instanceof Error
            ? err
            : new Error('Unable to open Google Sign-In popup. Please try again.')
        );
      }
    });
  }

  // Fallback if user clicks Sign In before the async GIS script finished loading
  return loadGisScript().then(() => {
    const readyClient = ensureTokenClient();
    if (!readyClient) {
      throw new Error('Google Sign-In is still initializing. Please tap Sign in again.');
    }
    return new Promise<{ user: GoogleDriveUser; accessToken: string }>((resolve, reject) => {
      pendingSignIn = { resolve, reject };
      try {
        readyClient.requestAccessToken({ prompt: 'select_account' });
      } catch (err) {
        pendingSignIn = null;
        reject(
          err instanceof Error
            ? err
            : new Error('Pop-up was blocked. Please tap Sign in with Google again.')
        );
      }
    });
  });
};

export const getAccessToken = (): string | null => {
  if (!cachedAccessToken) return null;
  if (tokenExpiresAt > 0 && Date.now() >= tokenExpiresAt) {
    cachedAccessToken = null;
    tokenExpiresAt = 0;
    return null;
  }
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
};

export const logout = async (): Promise<void> => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  pendingSignIn = null;

  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    await new Promise<void>((resolve) => {
      let finished = false;
      const done = () => {
        if (!finished) {
          finished = true;
          resolve();
        }
      };
      // Ensure sign-out never hangs if revoke request is slow or offline
      const timer = window.setTimeout(done, 1500);
      try {
        window.google!.accounts!.oauth2!.revoke(tokenToRevoke, () => {
          window.clearTimeout(timer);
          done();
        });
      } catch {
        window.clearTimeout(timer);
        done();
      }
    });
  }
};
