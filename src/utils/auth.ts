import { AppPlatform, AuthSessionResponse, AuthUser, TripPlan } from '../types';

const AUTH_TOKEN_KEY = 'ai_smart_travel_auth_token_v1';
const AUTH_USER_KEY = 'ai_smart_travel_auth_user_v1';
const API_BASE_URL_KEY = 'ai_smart_travel_api_base_url_v1';

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const platform = detectAppPlatform();
  try {
    const custom = (localStorage.getItem(API_BASE_URL_KEY) || '').trim().replace(/\/+$/, '');
    if (custom) return custom;
  } catch {
    // ignore
  }
  if (platform === 'android-app') {
    return 'http://10.0.2.2:3000';
  }
  return '';
}

export function setApiBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (!cleaned) {
      localStorage.removeItem(API_BASE_URL_KEY);
    } else {
      localStorage.setItem(API_BASE_URL_KEY, cleaned);
    }
  } catch {
    // ignore
  }
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export function wsApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  if (base) {
    return `${base.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')}${normalizedPath}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${normalizedPath}`;
}

export function detectAppPlatform(): AppPlatform {
  if (typeof window === 'undefined') return 'web';
  if (window.desktopApp?.platform === 'desktop-app') {
    return 'desktop-app';
  }
  if (window.Capacitor?.isNativePlatform?.()) {
    return 'android-app';
  }
  if (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  ) {
    return 'mobile-pwa';
  }
  return 'web';
}

export function getPlatformLabel(platform: AppPlatform): string {
  switch (platform) {
    case 'desktop-app':
      return 'Desktop App';
    case 'android-app':
      return 'Mobile App';
    case 'mobile-pwa':
      return 'Installed App (PWA)';
    default:
      return 'Web App';
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getCachedAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(user: AuthUser, token?: string): void {
  try {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // ignore
  }
}

function isValidTokenFormat(token: string | null): token is string {
  if (!token) return false;
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.startsWith('offline-session-');
}

function buildAuthHeaders(extraHeaders?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  const token = getAuthToken();
  if (isValidTokenFormat(token)) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function loginWithCredentials(
  email: string,
  password: string
): Promise<AuthSessionResponse> {
  const platform = detectAppPlatform();
  try {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password, platform }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Unable to sign in. Please check your credentials.');
    }

    saveAuthSession(data.user, data.token);
    return data as AuthSessionResponse;
  } catch (err: any) {
    // Offline standalone mobile/desktop fallback only when server is unreachable
    const isNetworkError =
      err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(err?.message || '');
    if (
      isNetworkError &&
      email.trim().toLowerCase() === 'traveler@smartplanner.in' &&
      password === 'Travel@2026'
    ) {
      const now = new Date().toISOString();
      const offlineUser: AuthUser = {
        id: 'usr-demo-traveler',
        name: 'Demo Traveler (Offline)',
        email: 'traveler@smartplanner.in',
        role: 'traveler',
        preferredOrigin: 'Hyderabad, Telangana, India',
        lastPlatform: platform,
        createdAt: now,
        lastLoginAt: now,
      };
      const offlineToken = `offline-session-${Date.now()}`;
      saveAuthSession(offlineUser, offlineToken);
      return { user: offlineUser, token: offlineToken };
    }
    throw err;
  }
}

export async function registerWithCredentials(params: {
  name: string;
  email: string;
  password: string;
  preferredOrigin?: string;
}): Promise<AuthSessionResponse> {
  const platform = detectAppPlatform();
  const res = await fetch(apiUrl('/api/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ ...params, platform }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Unable to create account.');
  }

  saveAuthSession(data.user, data.token);
  return data as AuthSessionResponse;
}

export async function verifyActiveSession(): Promise<AuthUser | null> {
  const token = getAuthToken();
  const cachedUser = getCachedAuthUser();

  try {
    const res = await fetch(apiUrl('/api/auth/me'), {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });

    if (res.status === 401) {
      clearAuthSession();
      return null;
    }

    if (!res.ok) {
      return cachedUser && isValidTokenFormat(token) ? cachedUser : null;
    }

    const data = await res.json();
    if (data?.user) {
      saveAuthSession(data.user);
      return data.user as AuthUser;
    }
    return cachedUser;
  } catch {
    // Allow offline cached session in PWA or Desktop App mode
    return cachedUser && isValidTokenFormat(token) ? cachedUser : null;
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
  } catch {
    // ignore network failures on logout
  } finally {
    clearAuthSession();
  }
}

export async function fetchUserTripsFromServer(): Promise<TripPlan[] | null> {
  try {
    const res = await fetch(apiUrl('/api/auth/trips'), {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.trips) ? (data.trips as TripPlan[]) : null;
  } catch {
    return null;
  }
}

export async function syncUserTripsToServer(trips: TripPlan[]): Promise<void> {
  try {
    await fetch(apiUrl('/api/auth/trips'), {
      method: 'PUT',
      headers: buildAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({ trips }),
    });
  } catch {
    // offline safe: localStorage remains up-to-date
  }
}
