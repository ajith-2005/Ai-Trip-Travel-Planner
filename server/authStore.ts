import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type AuthPlatform = 'web' | 'desktop-app' | 'mobile-pwa' | 'android-app';

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'traveler' | 'admin';
  preferredOrigin?: string;
  lastPlatform: AuthPlatform;
  createdAt: string;
  lastLoginAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: 'traveler' | 'admin';
  preferredOrigin?: string;
  lastPlatform: AuthPlatform;
  createdAt: string;
  lastLoginAt: string;
}

interface SessionTokenPayload {
  sub: string;
  email: string;
  jti: string;
  iat: number;
  exp: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TRIPS_DIR = path.join(DATA_DIR, 'trips');
const SECRET_FILE = path.join(DATA_DIR, 'auth-secret.key');

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const revokedTokenIds = new Set<string>();

function ensureDataDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(TRIPS_DIR)) {
    fs.mkdirSync(TRIPS_DIR, { recursive: true });
  }
}

function getSigningSecret(): string {
  const envSecret = (process.env.AUTH_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  ensureDataDirs();
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (existing.length >= 32) {
      return existing;
    }
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function sanitizePlatform(platform: unknown): AuthPlatform {
  if (
    platform === 'web' ||
    platform === 'desktop-app' ||
    platform === 'mobile-pwa' ||
    platform === 'android-app'
  ) {
    return platform;
  }
  return 'web';
}

export function toPublicUser(record: StoredUserRecord): PublicUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    preferredOrigin: record.preferredOrigin,
    lastPlatform: record.lastPlatform,
    createdAt: record.createdAt,
    lastLoginAt: record.lastLoginAt,
  };
}

function readUsers(): StoredUserRecord[] {
  ensureDataDirs();
  if (!fs.existsSync(USERS_FILE)) {
    const now = new Date().toISOString();
    const demoUser: StoredUserRecord = {
      id: 'usr-demo-traveler',
      name: 'Demo Traveler',
      email: 'traveler@smartplanner.in',
      passwordHash: hashPassword('Travel@2026'),
      role: 'traveler',
      preferredOrigin: 'Hyderabad, Telangana, India',
      lastPlatform: 'web',
      createdAt: now,
      lastLoginAt: now,
    };
    fs.writeFileSync(USERS_FILE, JSON.stringify([demoUser], null, 2), 'utf8');
    return [demoUser];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUserRecord[]): void {
  ensureDataDirs();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

// Seed default demo user on startup so credentials work immediately
export function initializeAuthStore(): void {
  readUsers();
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function issueSessionToken(user: StoredUserRecord): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    jti: crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest();
  return `${encodedPayload}.${base64UrlEncode(signature)}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encodedPayload)
      .digest();
    const expectedSigB64 = base64UrlEncode(expectedSig);
    const sigA = Buffer.from(encodedSig);
    const sigB = Buffer.from(expectedSigB64);
    if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionTokenPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (revokedTokenIds.has(payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): void {
  const verified = verifySessionToken(token);
  if (verified?.jti) {
    revokedTokenIds.add(verified.jti);
  }
}

export function getUserById(userId: string): PublicUser | null {
  const users = readUsers();
  const found = users.find((u) => u.id === userId);
  return found ? toPublicUser(found) : null;
}

export function registerUser(params: {
  name: string;
  email: string;
  password: string;
  preferredOrigin?: string;
  platform?: unknown;
}): { ok: true; user: PublicUser; token: string } | { ok: false; status: number; error: string } {
  const name = params.name.trim();
  const email = normalizeEmail(params.email);
  const password = params.password;
  const platform = sanitizePlatform(params.platform);

  if (name.length < 2 || name.length > 80) {
    return { ok: false, status: 400, error: 'Full name must be between 2 and 80 characters.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6 || password.length > 128) {
    return { ok: false, status: 400, error: 'Password must be between 6 and 128 characters.' };
  }

  const users = readUsers();
  if (users.some((u) => u.email === email)) {
    return { ok: false, status: 409, error: 'An account with this email already exists. Please sign in.' };
  }

  const now = new Date().toISOString();
  const newUser: StoredUserRecord = {
    id: `usr-${crypto.randomUUID()}`,
    name,
    email,
    passwordHash: hashPassword(password),
    role: 'traveler',
    preferredOrigin: params.preferredOrigin?.trim().slice(0, 120) || 'Hyderabad, Telangana, India',
    lastPlatform: platform,
    createdAt: now,
    lastLoginAt: now,
  };

  users.push(newUser);
  writeUsers(users);

  return {
    ok: true,
    user: toPublicUser(newUser),
    token: issueSessionToken(newUser),
  };
}

export function authenticateUser(params: {
  email: string;
  password: string;
  platform?: unknown;
}): { ok: true; user: PublicUser; token: string } | { ok: false; status: number; error: string } {
  const email = normalizeEmail(params.email);
  const password = params.password;
  const platform = sanitizePlatform(params.platform);

  if (!isValidEmail(email) || !password) {
    return { ok: false, status: 400, error: 'Valid email and password are required.' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx < 0) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }

  const record = users[idx];
  if (!verifyPassword(password, record.passwordHash)) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }

  record.lastLoginAt = new Date().toISOString();
  record.lastPlatform = platform;
  users[idx] = record;
  writeUsers(users);

  return {
    ok: true,
    user: toPublicUser(record),
    token: issueSessionToken(record),
  };
}

function getSafeUserTripsFile(userId: string): string | null {
  if (!/^usr-[a-zA-Z0-9_-]{3,80}$/.test(userId)) {
    return null;
  }
  ensureDataDirs();
  return path.join(TRIPS_DIR, `${userId}.json`);
}

export function getUserTrips(userId: string): unknown[] {
  const filePath = getSafeUserTripsFile(userId);
  if (!filePath || !fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserTrips(userId: string, trips: unknown[]): boolean {
  const filePath = getSafeUserTripsFile(userId);
  if (!filePath) return false;
  const boundedTrips = trips.slice(0, 50);
  fs.writeFileSync(filePath, JSON.stringify(boundedTrips, null, 2), 'utf8');
  return true;
}
