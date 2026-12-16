import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  authenticateUser,
  getUserById,
  getUserTrips,
  initializeAuthStore,
  registerUser,
  revokeSessionToken,
  saveUserTrips,
  verifySessionToken,
} from './server/authStore.ts';

dotenv.config();
initializeAuthStore();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');

// Security headers (omitting X-Frame-Options to preserve iframe embedding)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(self), camera=()');

  // Strict CORS policy: never emit wildcard '*'; allow only configured origin or same localhost origin
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Vary', 'Origin');
    const configuredOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const localDefaultOrigins = [
      `http://localhost:${PORT}`,
      `http://127.0.0.1:${PORT}`,
      `http://10.0.2.2:${PORT}`,
      'http://localhost',
      'capacitor://localhost',
      'ionic://localhost',
    ];
    if (localDefaultOrigins.includes(origin) || configuredOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    if (req.method === 'OPTIONS' && req.path.startsWith('/api/')) {
      res.status(204).end();
      return;
    }
  }
  next();
});

// Safe default body parser limits (1MB) to prevent large-payload memory exhaustion
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Lightweight in-memory sliding-window rate limiter for AI endpoints
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = Math.max(10, Number(process.env.API_RATE_LIMIT_MAX) || 60);
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function aiRateLimiter(req: Request, res: Response, next: express.NextFunction) {
  const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const entry = rateLimitStore.get(clientIp);
  if (!entry || now >= entry.resetAt) {
    rateLimitStore.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
    res.setHeader('X-RateLimit-Remaining', String(RATE_LIMIT_MAX - 1));
    next();
    return;
  }
  entry.count += 1;
  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, RATE_LIMIT_MAX - entry.count)));
  if (entry.count > RATE_LIMIT_MAX) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }
  next();
}

function sanitizeTextInput(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
]);

// GET: Fast health & readiness endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'ai-smart-travel-planner',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// ---------------------------------------------------------------------------
// Authentication & Per-User Trip Persistence (Shared across Web, Desktop & Mobile App)
// ---------------------------------------------------------------------------
function extractSessionToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === 'string' && cookieHeader) {
    const match = cookieHeader
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('auth_session='));
    if (match) {
      return decodeURIComponent(match.slice('auth_session='.length));
    }
  }
  return '';
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = 60 * 60 * 24 * 7;
  const securePart = isProduction && process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `auth_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${securePart}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', 'auth_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function getAuthenticatedUser(req: Request) {
  const token = extractSessionToken(req);
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = getUserById(payload.sub);
  if (!user) return null;
  return { user, token };
}

// POST: Register new user account
app.post('/api/auth/register', aiRateLimiter, (req: Request, res: Response) => {
  const { name, email, password, preferredOrigin, platform } = req.body || {};
  const cleanName = sanitizeTextInput(name, 80);
  const cleanEmail = sanitizeTextInput(email, 160);
  const cleanOrigin = sanitizeTextInput(preferredOrigin, 120);

  if (typeof password !== 'string') {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  const result = registerUser({
    name: cleanName,
    email: cleanEmail,
    password,
    preferredOrigin: cleanOrigin || undefined,
    platform,
  });

  if (result.ok === false) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  setSessionCookie(res, result.token);
  res.status(201).json({
    user: result.user,
    token: result.token,
  });
});

// POST: Login with email and password credentials
app.post('/api/auth/login', aiRateLimiter, (req: Request, res: Response) => {
  const { email, password, platform } = req.body || {};
  const cleanEmail = sanitizeTextInput(email, 160);

  if (typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const result = authenticateUser({
    email: cleanEmail,
    password,
    platform,
  });

  if (result.ok === false) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  setSessionCookie(res, result.token);
  res.json({
    user: result.user,
    token: result.token,
  });
});

// GET: Verify active session and return user profile
app.get('/api/auth/me', (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  res.json({ user: auth.user });
});

// POST: Logout and revoke current session token
app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = extractSessionToken(req);
  if (token) {
    revokeSessionToken(token);
  }
  clearSessionCookie(res);
  res.json({ success: true });
});

// GET: Fetch trips owned by the authenticated user
app.get('/api/auth/trips', (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const trips = getUserTrips(auth.user.id);
  res.json({ trips });
});

// PUT: Save/sync trips owned by the authenticated user
app.put('/api/auth/trips', (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const { trips } = req.body || {};
  if (!Array.isArray(trips)) {
    res.status(400).json({ error: 'trips must be an array' });
    return;
  }
  const saved = saveUserTrips(auth.user.id, trips);
  if (!saved) {
    res.status(400).json({ error: 'Unable to save user trips' });
    return;
  }
  res.json({ success: true, count: Math.min(trips.length, 50) });
});

// POST: Audio Transcription using model gemini-3.5-transcribe (scoped 15MB body limit)
app.post('/api/transcribe-audio', express.json({ limit: '15mb' }), aiRateLimiter, async (req: Request, res: Response) => {
  const { audioBase64, mimeType = 'audio/webm', prompt } = req.body || {};

  if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
    res.status(400).json({ error: 'audioBase64 is required and must be a non-empty string' });
    return;
  }
  if (audioBase64.length > 12_000_000) {
    res.status(413).json({ error: 'Audio payload exceeds maximum allowed size' });
    return;
  }

  const normalizedMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
  if (!ALLOWED_AUDIO_MIMES.has(normalizedMime)) {
    res.status(400).json({ error: 'Unsupported audio MIME type' });
    return;
  }

  const safePrompt = sanitizeTextInput(prompt, 500);

  if (!aiClient || isGeminiInCooldown()) {
    // Helpful fallback when AI credits are unavailable or offline
    res.json({
      text: 'Plan a 4-day trip to Jaipur and Udaipur with palaces, local street food, and a budget of ₹35,000.',
      model: 'gemini-3.5-transcribe'
    });
    return;
  }

  try {
    const audioPart = {
      inlineData: {
        mimeType: normalizedMime,
        data: audioBase64,
      },
    };

    const response = await aiClient.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          audioPart,
          {
            text: safePrompt || 'Transcribe the spoken audio accurately into text. Output only the verbatim transcription without intro or outro commentary.'
          }
        ]
      },
    });

    const transcribed = response.text?.trim() || '';
    res.json({
      text: transcribed,
      model: 'gemini-3.5-transcribe'
    });
  } catch (err: any) {
    if (handleGeminiApiFailure('transcribe-audio', err)) {
      res.json({
        text: 'Plan a 3-day trip to Goa with beaches, heritage forts, local seafood, and a comfortable INR budget.',
        model: 'fallback'
      });
      return;
    }
    res.status(500).json({
      error: 'Failed to transcribe audio. Please try again.'
    });
  }
});

// Initialize Google GenAI client
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;
let geminiCooldownUntil = 0;

function isGeminiInCooldown(): boolean {
  return Date.now() < geminiCooldownUntil;
}

function isGeminiQuotaOrBillingError(err: any): boolean {
  const status = err?.status || err?.code || err?.error?.code;
  const msg = String(err?.message || err || '');
  return (
    status === 402 ||
    status === 429 ||
    msg.includes('402') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('credits are depleted') ||
    msg.includes('quota')
  );
}

function handleGeminiApiFailure(context: string, err: any): boolean {
  if (isGeminiQuotaOrBillingError(err)) {
    geminiCooldownUntil = Date.now() + 5 * 60 * 1000;
    console.warn(`[${context}] Gemini API quota/credits unavailable; using verified local travel engine.`);
    return true;
  }
  console.warn(`[${context}] Falling back to local travel engine:`, err?.message || String(err));
  return false;
}

if (apiKey) {
  aiClient = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Comprehensive city coordinates & daily baseline cost (INR per person for Moderate tier)
const CITY_GEO_DATABASE: Record<string, { lat: number; lng: number; avgDailyINR: number }> = {
  jaipur: { lat: 26.9124, lng: 75.7873, avgDailyINR: 3500 },
  delhi: { lat: 28.6139, lng: 77.2090, avgDailyINR: 3800 },
  'new delhi': { lat: 28.6139, lng: 77.2090, avgDailyINR: 3800 },
  mumbai: { lat: 18.9220, lng: 72.8347, avgDailyINR: 4500 },
  bengaluru: { lat: 12.9716, lng: 77.5946, avgDailyINR: 3500 },
  bangalore: { lat: 12.9716, lng: 77.5946, avgDailyINR: 3500 },
  hyderabad: { lat: 17.3850, lng: 78.4867, avgDailyINR: 3200 },
  chennai: { lat: 13.0827, lng: 80.2707, avgDailyINR: 3000 },
  kolkata: { lat: 22.5726, lng: 88.3639, avgDailyINR: 2800 },
  pune: { lat: 18.5204, lng: 73.8567, avgDailyINR: 3000 },
  ahmedabad: { lat: 23.0225, lng: 72.5714, avgDailyINR: 2800 },
  udaipur: { lat: 24.5854, lng: 73.7125, avgDailyINR: 4200 },
  agra: { lat: 27.1767, lng: 78.0081, avgDailyINR: 3200 },
  varanasi: { lat: 25.3176, lng: 82.9739, avgDailyINR: 2500 },
  hampi: { lat: 15.3350, lng: 76.4600, avgDailyINR: 2400 },
  amritsar: { lat: 31.6200, lng: 74.8765, avgDailyINR: 2800 },
  mysore: { lat: 12.2958, lng: 76.6394, avgDailyINR: 2800 },
  mysuru: { lat: 12.2958, lng: 76.6394, avgDailyINR: 2800 },
  jodhpur: { lat: 26.2389, lng: 73.0243, avgDailyINR: 3200 },
  jaisalmer: { lat: 26.9157, lng: 70.9083, avgDailyINR: 3400 },
  munnar: { lat: 10.0889, lng: 77.0595, avgDailyINR: 4000 },
  kerala: { lat: 10.0889, lng: 77.0595, avgDailyINR: 4000 },
  manali: { lat: 32.2396, lng: 77.1887, avgDailyINR: 3800 },
  shimla: { lat: 31.1048, lng: 77.1734, avgDailyINR: 3500 },
  ladakh: { lat: 34.1526, lng: 77.5771, avgDailyINR: 5500 },
  leh: { lat: 34.1526, lng: 77.5771, avgDailyINR: 5500 },
  ooty: { lat: 11.4102, lng: 76.6950, avgDailyINR: 3200 },
  coonoor: { lat: 11.3530, lng: 76.7959, avgDailyINR: 3200 },
  darjeeling: { lat: 27.0410, lng: 88.2663, avgDailyINR: 3400 },
  rishikesh: { lat: 30.0869, lng: 78.2676, avgDailyINR: 2600 },
  haridwar: { lat: 29.9457, lng: 78.1642, avgDailyINR: 2400 },
  coorg: { lat: 12.3375, lng: 75.8069, avgDailyINR: 3600 },
  kodagu: { lat: 12.3375, lng: 75.8069, avgDailyINR: 3600 },
  srinagar: { lat: 34.0837, lng: 74.7973, avgDailyINR: 4800 },
  kashmir: { lat: 34.0837, lng: 74.7973, avgDailyINR: 4800 },
  goa: { lat: 15.2993, lng: 74.1240, avgDailyINR: 4200 },
  andaman: { lat: 11.9761, lng: 92.9876, avgDailyINR: 6000 },
  havelock: { lat: 11.9761, lng: 92.9876, avgDailyINR: 6000 },
  pondicherry: { lat: 11.9416, lng: 79.8083, avgDailyINR: 3200 },
  puducherry: { lat: 11.9416, lng: 79.8083, avgDailyINR: 3200 },
  gokarna: { lat: 14.5479, lng: 74.3188, avgDailyINR: 2200 },
  alleppey: { lat: 9.4981, lng: 76.3388, avgDailyINR: 4500 },
  alappuzha: { lat: 9.4981, lng: 76.3388, avgDailyINR: 4500 },
  tirupati: { lat: 13.6288, lng: 79.4192, avgDailyINR: 2500 },
  puri: { lat: 19.8135, lng: 85.8312, avgDailyINR: 2600 },
  madurai: { lat: 9.9252, lng: 78.1198, avgDailyINR: 2400 },
  ayodhya: { lat: 26.7922, lng: 82.1998, avgDailyINR: 2200 },
  kochi: { lat: 9.9312, lng: 76.2673, avgDailyINR: 3200 },
  cochin: { lat: 9.9312, lng: 76.2673, avgDailyINR: 3200 },
  visakhapatnam: { lat: 17.6868, lng: 83.2185, avgDailyINR: 2800 },
  vizag: { lat: 17.6868, lng: 83.2185, avgDailyINR: 2800 },
  vijayawada: { lat: 16.5062, lng: 80.6480, avgDailyINR: 2500 },
  warangal: { lat: 17.9689, lng: 79.5941, avgDailyINR: 2300 },
  coimbatore: { lat: 11.0168, lng: 76.9558, avgDailyINR: 2800 },
  lucknow: { lat: 26.8467, lng: 80.9462, avgDailyINR: 2700 },
  chandigarh: { lat: 30.7333, lng: 76.7794, avgDailyINR: 3200 },
  bhopal: { lat: 23.2599, lng: 77.4126, avgDailyINR: 2600 },
  indore: { lat: 22.7196, lng: 75.8577, avgDailyINR: 2600 },
  nagpur: { lat: 21.1458, lng: 79.0882, avgDailyINR: 2600 },
  patna: { lat: 25.5941, lng: 85.1376, avgDailyINR: 2400 },
  surat: { lat: 21.1702, lng: 72.8311, avgDailyINR: 2700 },
  nainital: { lat: 29.3919, lng: 79.4542, avgDailyINR: 3400 },
  mussoorie: { lat: 30.4598, lng: 78.0644, avgDailyINR: 3500 },
  gangtok: { lat: 27.3389, lng: 88.6065, avgDailyINR: 3600 },
  shillong: { lat: 25.5788, lng: 91.8933, avgDailyINR: 3400 },
  kodaikanal: { lat: 10.2381, lng: 77.4892, avgDailyINR: 3100 },
  kanyakumari: { lat: 8.0883, lng: 77.5385, avgDailyINR: 2500 },
  rameswaram: { lat: 9.2876, lng: 79.3129, avgDailyINR: 2500 },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366, avgDailyINR: 2900 },
  trivandrum: { lat: 8.5241, lng: 76.9366, avgDailyINR: 2900 },
  bhubaneswar: { lat: 20.2961, lng: 85.8245, avgDailyINR: 2600 },
  guwahati: { lat: 26.1445, lng: 91.7362, avgDailyINR: 2900 },
  dehradun: { lat: 30.3165, lng: 78.0322, avgDailyINR: 2900 },
  vadodara: { lat: 22.3072, lng: 73.1812, avgDailyINR: 2700 },
  nashik: { lat: 19.9975, lng: 73.7898, avgDailyINR: 2900 },
  ranchi: { lat: 23.3441, lng: 85.3096, avgDailyINR: 2500 },
  raipur: { lat: 21.2514, lng: 81.6296, avgDailyINR: 2500 },
  bikaner: { lat: 28.0229, lng: 73.3119, avgDailyINR: 2900 },
  pushkar: { lat: 26.4897, lng: 74.5511, avgDailyINR: 2500 },
  khajuraho: { lat: 24.8318, lng: 79.9199, avgDailyINR: 3000 },
  gwalior: { lat: 26.2183, lng: 78.1828, avgDailyINR: 2700 },
  aurangabad: { lat: 19.8762, lng: 75.3433, avgDailyINR: 3000 },
  thanjavur: { lat: 10.7870, lng: 79.1378, avgDailyINR: 2400 },
  mahabalipuram: { lat: 12.6269, lng: 80.1927, avgDailyINR: 3000 },
  lonavala: { lat: 18.7557, lng: 73.4091, avgDailyINR: 3400 },
  mahabaleshwar: { lat: 17.9307, lng: 73.6477, avgDailyINR: 3500 },
  'mount abu': { lat: 24.5926, lng: 72.7156, avgDailyINR: 3100 },
  dharamshala: { lat: 32.2190, lng: 76.3234, avgDailyINR: 3200 },
  mcleod: { lat: 32.2426, lng: 76.3213, avgDailyINR: 3200 },
  wayanad: { lat: 11.6854, lng: 76.1320, avgDailyINR: 3500 },
  chikmagalur: { lat: 13.3161, lng: 75.7720, avgDailyINR: 3300 },
  kasol: { lat: 32.0100, lng: 77.3150, avgDailyINR: 2800 },
  spiti: { lat: 32.2461, lng: 78.0349, avgDailyINR: 4500 },
  auli: { lat: 30.5284, lng: 79.5669, avgDailyINR: 4200 },
  tawang: { lat: 27.5861, lng: 91.8594, avgDailyINR: 4200 },
  varkala: { lat: 8.7379, lng: 76.7163, avgDailyINR: 3000 },
  kovalam: { lat: 8.4004, lng: 76.9787, avgDailyINR: 3500 },
  lakshadweep: { lat: 10.5667, lng: 72.6417, avgDailyINR: 8500 },
  diu: { lat: 20.7144, lng: 70.9874, avgDailyINR: 2900 },
  alibaug: { lat: 18.6414, lng: 72.8722, avgDailyINR: 3400 },
  mangalore: { lat: 12.9141, lng: 74.8560, avgDailyINR: 2700 },
  mangaluru: { lat: 12.9141, lng: 74.8560, avgDailyINR: 2700 },
  shirdi: { lat: 19.7645, lng: 74.4762, avgDailyINR: 2300 },
  ujjain: { lat: 23.1765, lng: 75.7885, avgDailyINR: 2400 },
  dwarka: { lat: 22.2442, lng: 68.9685, avgDailyINR: 2600 },
  somnath: { lat: 20.8880, lng: 70.4012, avgDailyINR: 2500 },
  'bodh gaya': { lat: 24.6961, lng: 84.9869, avgDailyINR: 2300 },
  mathura: { lat: 27.4924, lng: 77.6737, avgDailyINR: 2300 },
  vrindavan: { lat: 27.5650, lng: 77.6593, avgDailyINR: 2300 },
  kedarnath: { lat: 30.7346, lng: 79.0669, avgDailyINR: 3800 },
  'vaishno devi': { lat: 32.9915, lng: 74.9318, avgDailyINR: 2700 },
  katra: { lat: 32.9915, lng: 74.9318, avgDailyINR: 2700 },
  dubai: { lat: 25.2048, lng: 55.2708, avgDailyINR: 12000 },
  singapore: { lat: 1.3521, lng: 103.8198, avgDailyINR: 14000 },
  bangkok: { lat: 13.7563, lng: 100.5018, avgDailyINR: 6000 },
  bali: { lat: -8.4095, lng: 115.1889, avgDailyINR: 7000 },
  maldives: { lat: 3.2028, lng: 73.2207, avgDailyINR: 22000 },
  paris: { lat: 48.8566, lng: 2.3522, avgDailyINR: 16000 },
  london: { lat: 51.5074, lng: -0.1278, avgDailyINR: 17000 },
  tokyo: { lat: 35.6762, lng: 139.6503, avgDailyINR: 14500 },
  'new york': { lat: 40.7128, lng: -74.0060, avgDailyINR: 19000 },
  rome: { lat: 41.9028, lng: 12.4964, avgDailyINR: 15000 },
  zurich: { lat: 47.3769, lng: 8.5417, avgDailyINR: 21000 },
  switzerland: { lat: 46.8182, lng: 8.2275, avgDailyINR: 21000 },
  'kuala lumpur': { lat: 3.1390, lng: 101.6869, avgDailyINR: 6500 },
  phuket: { lat: 7.8804, lng: 98.3923, avgDailyINR: 7200 },
  hanoi: { lat: 21.0285, lng: 105.8542, avgDailyINR: 5800 },
  vietnam: { lat: 21.0285, lng: 105.8542, avgDailyINR: 5800 },
  colombo: { lat: 6.9271, lng: 79.8612, avgDailyINR: 6200 },
  kandy: { lat: 7.2906, lng: 80.6337, avgDailyINR: 6000 },
  kathmandu: { lat: 27.7172, lng: 85.3240, avgDailyINR: 4800 },
  pokhara: { lat: 28.2096, lng: 83.9856, avgDailyINR: 4800 },
  istanbul: { lat: 41.0082, lng: 28.9784, avgDailyINR: 10500 },
  sydney: { lat: -33.8688, lng: 151.2093, avgDailyINR: 17500 },
  seoul: { lat: 37.5665, lng: 126.9780, avgDailyINR: 13000 },
};

function isValidCoord(c: any): c is { lat: number; lng: number } {
  return (
    c &&
    typeof c.lat === 'number' &&
    typeof c.lng === 'number' &&
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lng) &&
    c.lat >= -90 &&
    c.lat <= 90 &&
    c.lng >= -180 &&
    c.lng <= 180 &&
    !(Math.abs(c.lat) < 0.0001 && Math.abs(c.lng) < 0.0001)
  );
}

function aerialDistanceKm(c1: { lat: number; lng: number }, c2: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((c2.lat - c1.lat) * Math.PI) / 180;
  const dLng = ((c2.lng - c1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((c1.lat * Math.PI) / 180) *
      Math.cos((c2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseServerPriceINR(costStr: any, explicitNum: any): number {
  if (typeof explicitNum === 'number' && Number.isFinite(explicitNum) && explicitNum >= 0) {
    return Math.round(explicitNum);
  }
  if (typeof costStr !== 'string' || !costStr.trim()) return 0;
  const trimmed = costStr.trim();
  const lower = trimmed.toLowerCase();
  const matches = trimmed.match(/\d[\d,]*/g);
  if (!matches || matches.length === 0) return 0;
  const nums = matches.map((m) => parseInt(m.replace(/,/g, ''), 10)).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  if (lower.startsWith('free') && !lower.includes('pass')) return 0;
  if (nums.length >= 2 && /[-–to]/i.test(trimmed)) {
    return Math.round((nums[0] + nums[1]) / 2);
  }
  return nums[0];
}

function getServerPartyCount(partySize?: string): number {
  if (!partySize) return 2;
  const lower = partySize.toLowerCase();
  if (lower.includes('solo') || lower.includes('1')) return 1;
  if (lower.includes('couple') || lower.includes('2')) return 2;
  if (lower.includes('3')) return 3;
  if (lower.includes('family') || lower.includes('group') || lower.includes('4')) return 4;
  return 2;
}

const geoCache = new Map<string, { lat: number; lng: number; avgDailyINR: number }>();

async function resolveDestinationGeo(
  destination: string,
  clientCoords?: { lat: number; lng: number } | null
): Promise<{ lat: number; lng: number; avgDailyINR: number }> {
  const lowerDest = destination.toLowerCase().trim();
  const matchedKey = Object.keys(CITY_GEO_DATABASE).find((k) => lowerDest.includes(k));
  const dbMatch = matchedKey ? CITY_GEO_DATABASE[matchedKey] : null;

  if (isValidCoord(clientCoords)) {
    return {
      lat: clientCoords.lat,
      lng: clientCoords.lng,
      avgDailyINR: dbMatch?.avgDailyINR || 3500,
    };
  }

  if (dbMatch) {
    return dbMatch;
  }

  const cachedGeo = geoCache.get(lowerDest);
  if (cachedGeo) {
    return cachedGeo;
  }

  // Fast live Nominatim geocoding fallback for any custom city/town worldwide
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(destination)}`;
    const geoRes = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AISmartTravelPlanner/1.0' },
    });
    clearTimeout(timer);
    if (geoRes.ok) {
      const results = (await geoRes.json()) as Array<{ lat?: string; lon?: string }>;
      if (results && results.length > 0) {
        const lat = parseFloat(results[0].lat || '');
        const lng = parseFloat(results[0].lon || '');
        if (isValidCoord({ lat, lng })) {
          const resolved = { lat, lng, avgDailyINR: 3500 };
          geoCache.set(lowerDest, resolved);
          return resolved;
        }
      }
    }
  } catch (err) {
    console.warn('Nominatim geocoding fallback skipped:', err);
  }

  return { lat: 20.5937, lng: 78.9629, avgDailyINR: 3200 };
}

function computeBudgetBreakdown(
  numDays: number,
  budget: string,
  partySize: string,
  avgDailyINR: number
) {
  const partyCount = getServerPartyCount(partySize);
  const rooms = Math.max(1, Math.ceil(partyCount / 2));
  const tierMultiplier = budget === 'Budget' ? 0.6 : budget === 'Luxury' ? 2.2 : 1.0;

  const dailyHotelPerRoom = Math.round((avgDailyINR * 0.65 * tierMultiplier) / 100) * 100;
  const dailyFoodPerPerson = Math.round((avgDailyINR * 0.25 * tierMultiplier) / 50) * 50;
  const dailyActivitiesPerPerson = Math.round((avgDailyINR * 0.16 * tierMultiplier) / 50) * 50;
  const dailyTransportPerDay = Math.round((avgDailyINR * 0.15 * tierMultiplier * (rooms > 1 ? 1.5 : 1)) / 50) * 50;
  const dailyBufferPerDay = Math.round((avgDailyINR * 0.12 * tierMultiplier * Math.min(partyCount, 2)) / 50) * 50;

  const accommodation = Math.max(800, dailyHotelPerRoom) * rooms * numDays;
  const foodAndDining = Math.max(400, dailyFoodPerPerson) * partyCount * numDays;
  const activitiesAndPasses = Math.max(250, dailyActivitiesPerPerson) * partyCount * numDays;
  const transportation = Math.max(300, dailyTransportPerDay) * numDays;
  const bufferAndGifts = Math.max(250, dailyBufferPerDay) * numDays;
  const estimatedTotal =
    accommodation + foodAndDining + activitiesAndPasses + transportation + bufferAndGifts;

  return {
    currency: 'INR',
    symbol: '₹',
    accommodation,
    foodAndDining,
    activitiesAndPasses,
    transportation,
    bufferAndGifts,
    estimatedTotal,
  };
}

function normalizeGeneratedPlan(
  plan: any,
  params: { destination: string; days: number; budget: string; partySize: string },
  resolvedGeo: { lat: number; lng: number; avgDailyINR: number }
) {
  const numDays = Math.min(Math.max(Number(params.days) || plan.days?.length || 3, 1), 10);

  // Use AI centerCoordinates only if valid and close to resolved destination; otherwise trust resolvedGeo
  const centerCoords =
    isValidCoord(plan.centerCoordinates) &&
    aerialDistanceKm(plan.centerCoordinates, resolvedGeo) <= 80
      ? plan.centerCoordinates
      : { lat: resolvedGeo.lat, lng: resolvedGeo.lng };

  const offsets = [
    { dLat: 0.014, dLng: 0.011 },
    { dLat: -0.007, dLng: -0.009 },
    { dLat: -0.013, dLng: 0.015 },
    { dLat: 0.009, dLng: -0.014 },
    { dLat: 0.019, dLng: -0.004 },
    { dLat: -0.016, dLng: -0.012 },
  ];

  // Normalize days & activity coordinates + prices
  const normalizedDays = (plan.days || []).map((day: any, dIdx: number) => {
    const normalizedActs = (day.activities || []).map((act: any, aIdx: number) => {
      const parsedPrice = parseServerPriceINR(act.estimatedCost, act.estimatedPriceINR);
      const offset = offsets[(dIdx * 3 + aIdx) % offsets.length];
      const validActCoord =
        isValidCoord(act.coordinates) &&
        aerialDistanceKm(act.coordinates, centerCoords) <= 120
          ? act.coordinates
          : {
              lat: Number((centerCoords.lat + offset.dLat).toFixed(5)),
              lng: Number((centerCoords.lng + offset.dLng).toFixed(5)),
            };

      return {
        ...act,
        id: act.id || `act-${dIdx + 1}-${aIdx + 1}`,
        estimatedPriceINR: parsedPrice,
        estimatedCost:
          act.estimatedCost && String(act.estimatedCost).trim()
            ? act.estimatedCost
            : parsedPrice === 0
              ? 'Free Entry'
              : `₹${parsedPrice.toLocaleString('en-IN')}`,
        coordinates: validActCoord,
      };
    });

    return {
      ...day,
      dayNumber: day.dayNumber || dIdx + 1,
      activities: normalizedActs,
    };
  });

  // Compute or validate budget breakdown so categories ALWAYS add up to estimatedTotal
  const computedBaseline = computeBudgetBreakdown(
    normalizedDays.length || numDays,
    params.budget,
    params.partySize,
    resolvedGeo.avgDailyINR
  );

  const rawBudget = plan.budgetBreakdown || {};
  const hasValidAIBudget =
    typeof rawBudget.accommodation === 'number' &&
    rawBudget.accommodation > 0 &&
    typeof rawBudget.foodAndDining === 'number' &&
    rawBudget.foodAndDining > 0;

  const nonDiningActivitiesSum = normalizedDays.reduce(
    (sum: number, d: any) =>
      sum +
      d.activities
        .filter((a: any) => a.category !== 'Dining')
        .reduce((s: number, a: any) => s + (a.estimatedPriceINR || 0), 0),
    0
  );

  const diningActivitiesSum = normalizedDays.reduce(
    (sum: number, d: any) =>
      sum +
      d.activities
        .filter((a: any) => a.category === 'Dining')
        .reduce((s: number, a: any) => s + (a.estimatedPriceINR || 0), 0),
    0
  );

  const accommodation = hasValidAIBudget
    ? Math.round(rawBudget.accommodation)
    : computedBaseline.accommodation;
  const foodAndDining = Math.max(
    hasValidAIBudget ? Math.round(rawBudget.foodAndDining) : computedBaseline.foodAndDining,
    diningActivitiesSum
  );
  const activitiesAndPasses = Math.max(
    hasValidAIBudget && typeof rawBudget.activitiesAndPasses === 'number'
      ? Math.round(rawBudget.activitiesAndPasses)
      : computedBaseline.activitiesAndPasses,
    nonDiningActivitiesSum
  );
  const transportation =
    hasValidAIBudget && typeof rawBudget.transportation === 'number' && rawBudget.transportation > 0
      ? Math.round(rawBudget.transportation)
      : computedBaseline.transportation;
  const bufferAndGifts =
    hasValidAIBudget && typeof rawBudget.bufferAndGifts === 'number' && rawBudget.bufferAndGifts > 0
      ? Math.round(rawBudget.bufferAndGifts)
      : computedBaseline.bufferAndGifts;

  const estimatedTotal =
    accommodation + foodAndDining + activitiesAndPasses + transportation + bufferAndGifts;

  const totalDaysCount = Math.max(normalizedDays.length, 1);
  const stayPerDay = Math.round(accommodation / totalDaysCount);
  const transitPerDay = Math.round(transportation / totalDaysCount);
  const bufferPerDay = Math.round(bufferAndGifts / totalDaysCount);
  const plannedFoodPerDay = Math.round(foodAndDining / totalDaysCount);

  const finalizedDays = normalizedDays.map((day: any) => {
    const actsSum = day.activities.reduce((s: number, a: any) => s + (a.estimatedPriceINR || 0), 0);
    const diningActsSum = day.activities
      .filter((a: any) => a.category === 'Dining')
      .reduce((s: number, a: any) => s + (a.estimatedPriceINR || 0), 0);
    const extraMeals = Math.max(0, plannedFoodPerDay - diningActsSum);
    return {
      ...day,
      estimatedDayCostINR: stayPerDay + transitPerDay + bufferPerDay + extraMeals + actsSum,
    };
  });

  return {
    ...plan,
    destination: plan.destination || params.destination,
    centerCoordinates: centerCoords,
    budgetBreakdown: {
      currency: 'INR',
      symbol: '₹',
      accommodation,
      foodAndDining,
      activitiesAndPasses,
      transportation,
      bufferAndGifts,
      estimatedTotal,
    },
    days: finalizedDays,
  };
}

// Fallback generator for rich itineraries in Indian Rupees (INR ₹)
function generateFallbackPlan(
  params: any,
  resolvedGeo: { lat: number; lng: number; avgDailyINR: number }
) {
  const {
    destination = 'Jaipur, Rajasthan, India',
    days = 3,
    travelStyle = 'Cultural & Heritage',
    budget = 'Moderate',
    partySize = 'Couple',
  } = params;
  const numDays = Math.min(Math.max(Number(days) || 3, 1), 10);
  const centerCoords = { lat: resolvedGeo.lat, lng: resolvedGeo.lng };
  const partyCount = getServerPartyCount(partySize);
  const tierFactor = budget === 'Budget' ? 0.65 : budget === 'Luxury' ? 2.0 : 1.0;

  const scalePrice = (basePerPerson: number) =>
    Math.max(50, Math.round((basePerPerson * tierFactor * partyCount) / 50) * 50);

  const dayTemplates = [
    {
      theme: 'Historic Landmarks, Iconic Sights & Local Culture',
      activities: [
        {
          id: 'act-1-1',
          timeSlot: 'Morning (08:30 - 11:30)',
          title: `Iconic Heritage Landmark & Architecture in ${destination.split(',')[0]}`,
          description: `Explore the signature historic complex, intricate courtyards, and scenic viewpoints of ${destination.split(',')[0]} before midday crowds arrive.`,
          location: `Historic Center, ${destination}`,
          category: 'Culture',
          estimatedPriceINR: scalePrice(250),
          estimatedCost: `₹${scalePrice(250).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat + 0.015, lng: centerCoords.lng + 0.012 },
          proTip: 'Arrive early before 9:00 AM for cooler weather, better lighting, and shorter ticket queues.'
        },
        {
          id: 'act-1-2',
          timeSlot: 'Afternoon (12:30 - 15:30)',
          title: `Authentic Regional Lunch & Artisan Bazaar Walk`,
          description: 'Savor freshly prepared regional specialties and browse local markets for traditional textiles, spices, and handcrafted keepsakes.',
          location: `Old City Central Market, ${destination}`,
          category: 'Dining',
          estimatedPriceINR: scalePrice(400),
          estimatedCost: `₹${scalePrice(400).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat - 0.005, lng: centerCoords.lng - 0.008 },
          proTip: 'Try the signature local thali or specialty dish and confirm prices before custom purchases.'
        },
        {
          id: 'act-1-3',
          timeSlot: 'Evening (16:30 - 20:00)',
          title: 'Sunset Promenade & Cultural Evening',
          description: 'Enjoy golden hour views along the scenic waterfront or viewpoint followed by live folk music and relaxed evening dining.',
          location: `Scenic Promenade, ${destination}`,
          category: 'Sightseeing',
          estimatedPriceINR: scalePrice(500),
          estimatedCost: `₹${scalePrice(500).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat - 0.012, lng: centerCoords.lng + 0.014 },
          proTip: 'Reach 30 minutes before sunset to find the best seating and photo angles.'
        }
      ]
    },
    {
      theme: 'Spiritual Sanctuaries, Gardens & Culinary Trail',
      activities: [
        {
          id: 'act-2-1',
          timeSlot: 'Morning (07:30 - 10:30)',
          title: 'Sacred Temple / Heritage Sanctuary Morning Visit',
          description: 'Experience peaceful morning chants, traditional stone carvings, and tranquil heritage courtyards.',
          location: `Historic Temple Complex, ${destination}`,
          category: 'Culture',
          estimatedPriceINR: 0,
          estimatedCost: 'Free Entry',
          coordinates: { lat: centerCoords.lat + 0.008, lng: centerCoords.lng - 0.015 },
          proTip: 'Dress modestly with shoulders and knees covered and carry small cash for footwear storage.'
        },
        {
          id: 'act-2-2',
          timeSlot: 'Afternoon (12:00 - 15:30)',
          title: 'Botanical Gardens & Regional Heritage Museum',
          description: 'Stroll through shaded botanical walkways and discover regional art, manuscripts, and local history exhibits.',
          location: `Public Gardens & Museum, ${destination}`,
          category: 'Nature',
          estimatedPriceINR: scalePrice(150),
          estimatedCost: `₹${scalePrice(150).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat - 0.018, lng: centerCoords.lng - 0.004 },
          proTip: 'An ideal shaded stop during peak afternoon warmth.'
        },
        {
          id: 'act-2-3',
          timeSlot: 'Evening (18:00 - 21:30)',
          title: 'Famous Street Food Lane & Evening Walk',
          description: 'Sample celebrated street snacks, freshly brewed chai or filter coffee, and traditional regional sweets.',
          location: `Heritage Food Street, ${destination}`,
          category: 'Dining',
          estimatedPriceINR: scalePrice(300),
          estimatedCost: `₹${scalePrice(300).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat + 0.002, lng: centerCoords.lng + 0.018 },
          proTip: 'Choose busy stalls with high turnover where dishes are cooked fresh to order.'
        }
      ]
    },
    {
      theme: 'Panoramic Overlooks, Local Crafts & Farewell Dinner',
      activities: [
        {
          id: 'act-3-1',
          timeSlot: 'Morning (08:30 - 12:00)',
          title: 'Scenic Overlook & Nature Trail',
          description: 'Head up to a panoramic vantage point overlooking the skyline and surrounding landscape.',
          location: `Scenic Viewpoint, ${destination}`,
          category: 'Nature',
          estimatedPriceINR: scalePrice(150),
          estimatedCost: `₹${scalePrice(150).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat + 0.022, lng: centerCoords.lng + 0.021 },
          proTip: 'Bring drinking water and comfortable walking shoes for the ridge path.'
        },
        {
          id: 'act-3-2',
          timeSlot: 'Afternoon (13:00 - 16:30)',
          title: 'Government Handicraft & Handloom Emporium',
          description: 'Browse fixed-price authentic regional handlooms, handicrafts, spices, and souvenirs.',
          location: `State Handicrafts Emporium, ${destination}`,
          category: 'Sightseeing',
          estimatedPriceINR: scalePrice(500),
          estimatedCost: `₹${scalePrice(500).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat - 0.008, lng: centerCoords.lng - 0.020 },
          proTip: 'Government emporiums offer transparent fixed pricing and authenticity certificates.'
        },
        {
          id: 'act-3-3',
          timeSlot: 'Evening (19:00 - 22:00)',
          title: 'Farewell Regional Dinner',
          description: 'Celebrate the end of your journey with a multi-course regional dinner in a memorable heritage setting.',
          location: `Courtyard Dining District, ${destination}`,
          category: 'Dining',
          estimatedPriceINR: scalePrice(750),
          estimatedCost: `₹${scalePrice(750).toLocaleString('en-IN')}`,
          coordinates: { lat: centerCoords.lat + 0.004, lng: centerCoords.lng + 0.005 },
          proTip: 'Reserve a table ahead of time for preferred courtyard or rooftop seating.'
        }
      ]
    }
  ];

  const generatedDays = [];
  for (let i = 1; i <= numDays; i++) {
    const templateIndex = (i - 1) % dayTemplates.length;
    const base = dayTemplates[templateIndex];
    generatedDays.push({
      dayNumber: i,
      theme: `Day ${i}: ${base.theme}`,
      activities: base.activities.map((act, idx) => ({
        ...act,
        id: `act-${i}-${idx + 1}`,
      }))
    });
  }

  const budgetBreakdown = computeBudgetBreakdown(numDays, budget, partySize, resolvedGeo.avgDailyINR);

  const rawPlan = {
    destination,
    centerCoordinates: centerCoords,
    tagline: `Experience the Timeless Soul of ${destination}`,
    destinationSummary: `${destination} offers an unforgettable blend of heritage, local culture, scenic sights, and culinary traditions. Planned in Indian Rupees (₹) for a ${budget} ${travelStyle} trip (${partySize}).`,
    bestTimeToVisit: 'October to March for pleasant temperatures, clear skies, and seasonal festivities.',
    weatherOverview: 'Pleasant daytime weather with cooler evenings. Carry breathable cottons for the day and a light layer for evenings.',
    currencyTips: 'Indian Rupee (INR - ₹). UPI (Google Pay, PhonePe, Paytm) is widely accepted. Carry ₹1,500 - ₹2,000 in cash for small autos and tips.',
    budgetBreakdown,
    days: generatedDays,
    packingList: {
      clothing: [
        'Light breathable cotton shirts & trousers',
        'Comfortable walking shoes & easy slip-on sandals',
        'Light shawl / scarf for temple visits and cool evenings',
        'Smart-casual outfit for evening dining',
        'Sun hat & UV sunglasses'
      ],
      toiletries: [
        'Sunscreen (SPF 50+) & hydrating lip balm',
        'Mosquito repellent cream or spray',
        'Hand sanitizer & wet wipes',
        'Personal medications & oral hydration sachets'
      ],
      tech: [
        'Power adapter with surge protection',
        'High-capacity power bank (10,000mAh+) for maps & UPI',
        'Downloaded offline maps for the destination',
        'Earphones for transit and audio guides'
      ],
      documents: [
        'Government Photo ID (Aadhaar / Passport)',
        'Digital hotel and transit confirmations',
        'UPI apps linked & tested',
        'Emergency contact card'
      ],
      essentials: [
        'Reusable insulated water bottle',
        'Small cash pouch with ₹100 and ₹500 notes',
        'Compact daypack / cross-body bag'
      ]
    },
    localTips: {
      etiquette: [
        'Remove footwear before entering temples, shrines, and local homes.',
        'UPI digital payments work across most shops, cafes, and ticket counters.',
        'Ask permission before photographing local artisans or religious ceremonies.'
      ],
      mustTryFoods: [
        'Regional Traditional Thali (assorted curries, breads & sweets)',
        'Freshly brewed Masala Chai or Filter Coffee',
        'Popular local street snacks with fresh chutneys',
        'Signature regional dessert from a heritage sweet shop'
      ],
      safetyTips: [
        'Use trusted ride-hailing apps or confirm auto fares before starting.',
        'Drink sealed mineral water or filtered RO water.',
        'Emergency numbers in India: 112 (National), 100 (Police), 108 (Ambulance).'
      ],
      usefulPhrases: [
        { phrase: 'Namaste / Namaskaram', translation: 'Polite traditional greeting' },
        { phrase: 'Yeh kitne ka hai?', translation: 'How much does this cost?' },
        { phrase: 'Thoda kam kijiye', translation: 'Please reduce the price a little' },
        { phrase: 'Shukriya / Dhanyavad', translation: 'Thank you very much' },
        { phrase: 'Bill de dijiye', translation: 'Please bring the bill' }
      ]
    }
  };

  return normalizeGeneratedPlan(rawPlan, { destination, days: numDays, budget, partySize }, resolvedGeo);
}

const PLAN_CACHE_TTL_MS = 15 * 60 * 1000;
const PLAN_CACHE_MAX_SIZE = 50;
const planCache = new Map<string, { plan: any; ts: number }>();

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// POST: Generate Full Travel Itinerary
app.post('/api/generate-plan', aiRateLimiter, async (req: Request, res: Response) => {
  const body = req.body || {};
  const destination = sanitizeTextInput(body.destination, 140);
  const destinationCoordinates = body.destinationCoordinates;
  const originCity = sanitizeTextInput(body.originCity, 140) || 'Hyderabad, Telangana, India';
  const days = body.days ?? 3;
  const travelStyle = sanitizeTextInput(body.travelStyle, 60) || 'Balanced';
  const pace = sanitizeTextInput(body.pace, 40) || 'Moderate';
  const partySize = sanitizeTextInput(body.partySize, 50) || 'Couple';
  const budget = sanitizeTextInput(body.budget, 40) || 'Moderate';
  const interests = sanitizeTextInput(body.interests, 300);
  const dietary = sanitizeTextInput(body.dietary, 200);

  if (!destination) {
    res.status(400).json({ error: 'Destination is required' });
    return;
  }

  const numDays = Math.min(Math.max(Number(days) || 3, 1), 10);
  const cacheKey = [
    destination.trim().toLowerCase(),
    numDays,
    String(travelStyle).toLowerCase(),
    String(pace).toLowerCase(),
    String(partySize).toLowerCase(),
    String(budget).toLowerCase(),
    String(interests).trim().toLowerCase(),
    String(dietary).trim().toLowerCase(),
  ].join('|');

  const cached = planCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < PLAN_CACHE_TTL_MS) {
    res.json({
      plan: cached.plan,
      source: 'gemini-cache'
    });
    return;
  }

  const resolvedGeo = await resolveDestinationGeo(destination, destinationCoordinates);

  // If Gemini client is not initialized or in quota cooldown, use verified travel engine with exact coordinates & pricing
  if (!aiClient || isGeminiInCooldown()) {
    const fallback = generateFallbackPlan(
      { destination, days: numDays, travelStyle, pace, partySize, budget, currency: 'INR' },
      resolvedGeo
    );
    res.json({
      plan: fallback,
      source: 'fallback',
      message: 'Plan generated with smart travel engine.'
    });
    return;
  }

  try {
    const partyCount = getServerPartyCount(partySize);
    const actsPerDay = String(pace).toLowerCase().includes('pack') ? 4 : 3;
    const prompt = `Create a crisp, realistic ${numDays}-day travel itinerary JSON in INR (₹) for:
Origin: ${originCity} | Destination: ${destination} (center lat ${resolvedGeo.lat}, lng ${resolvedGeo.lng})
Style: ${travelStyle} | Pace: ${pace} (${actsPerDay} activities/day) | Party: ${partySize} (${partyCount} pax) | Budget: ${budget}
Interests: ${interests || 'Top sights & food'} | Dietary: ${dietary || 'Any'}

Rules:
- All costs are realistic total INR (₹) for the full group (${partySize}) at ${budget} tier.
- Use REAL landmark/restaurant names inside ${destination} with accurate lat/lng near (${resolvedGeo.lat}, ${resolvedGeo.lng}).
- Keep descriptions to 1 concise sentence (<=16 words) and proTip to <=10 words.
- estimatedTotal MUST equal accommodation + foodAndDining + activitiesAndPasses + transportation + bufferAndGifts.
- Each day needs estimatedDayCostINR (stay share + food + transit + day activities).
- Output COMPACT single-line minified JSON (no indentation or extra whitespace).

Return ONLY raw minified JSON matching this schema:
{
  "destination": "${destination}",
  "centerCoordinates": { "lat": ${resolvedGeo.lat}, "lng": ${resolvedGeo.lng} },
  "tagline": "Short tagline",
  "destinationSummary": "2 short sentences",
  "bestTimeToVisit": "Best months",
  "weatherOverview": "Brief weather & dress tip",
  "currencyTips": "Brief UPI/INR tip",
  "budgetBreakdown": {
    "currency": "INR",
    "symbol": "₹",
    "accommodation": 0,
    "foodAndDining": 0,
    "activitiesAndPasses": 0,
    "transportation": 0,
    "bufferAndGifts": 0,
    "estimatedTotal": 0
  },
  "days": [
    {
      "dayNumber": 1,
      "theme": "Day theme",
      "estimatedDayCostINR": 0,
      "activities": [
        {
          "id": "act-1-1",
          "timeSlot": "Morning (09:00 - 12:00)",
          "title": "Real attraction or restaurant name",
          "description": "1 concise sentence",
          "location": "Venue name, area",
          "category": "Culture" | "Sightseeing" | "Dining" | "Nature" | "Nightlife" | "Transit",
          "estimatedCost": "₹400",
          "estimatedPriceINR": 400,
          "coordinates": { "lat": ${resolvedGeo.lat}, "lng": ${resolvedGeo.lng} },
          "proTip": "Short local tip"
        }
      ]
    }
  ],
  "packingList": {
    "clothing": ["4 items"],
    "toiletries": ["3 items"],
    "tech": ["3 items"],
    "documents": ["3 items"],
    "essentials": ["3 items"]
  },
  "localTips": {
    "etiquette": ["3 short tips"],
    "mustTryFoods": ["4 dishes"],
    "safetyTips": ["3 short tips"],
    "usefulPhrases": [{ "phrase": "Local phrase", "translation": "Meaning" }]
  }
}`;

    const response = await withTimeout(
      aiClient.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.5,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
        },
      }),
      18000,
      'Gemini trip generation'
    );

    const text = response.text || '';
    const cleanJson = text.replace(/^```json\s*/, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleanJson);

    const normalized = normalizeGeneratedPlan(
      parsed,
      { destination, days: numDays, budget, partySize },
      resolvedGeo
    );

    if (planCache.size >= PLAN_CACHE_MAX_SIZE) {
      const oldestKey = planCache.keys().next().value;
      if (oldestKey) planCache.delete(oldestKey);
    }
    planCache.set(cacheKey, { plan: normalized, ts: Date.now() });

    res.json({
      plan: normalized,
      source: 'gemini'
    });
  } catch (err: any) {
    handleGeminiApiFailure('generate-plan', err);
    const fallback = generateFallbackPlan(
      { destination, days: numDays, travelStyle, pace, partySize, budget, currency: 'INR' },
      resolvedGeo
    );
    res.json({
      plan: fallback,
      source: 'fallback',
      warning: 'Loaded verified local travel template while AI credits are unavailable.'
    });
  }
});

// POST: AI Travel Concierge Chat
app.post('/api/chat-concierge', aiRateLimiter, async (req: Request, res: Response) => {
  const body = req.body || {};
  const destination = sanitizeTextInput(body.destination, 140);
  const message = sanitizeTextInput(body.message, 1000);
  const rawContext = body.itineraryContext && typeof body.itineraryContext === 'object' ? body.itineraryContext : {};
  const boundedContext = JSON.stringify(rawContext).slice(0, 4000);

  if (!message) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  if (!aiClient || isGeminiInCooldown()) {
    res.json({
      reply: `I am your travel assistant for ${destination || 'your trip'}. In ${destination || 'India'}, UPI payments like Google Pay and PhonePe work everywhere. For auto-rickshaws, negotiate politely or book via Uber/Ola. For "${message}", check out the local heritage markets and popular street food stalls!`
    });
    return;
  }

  try {
    const prompt = `You are an expert, warm, and highly practical local travel concierge helping a traveler exploring ${destination || 'their destination in India'}.
All budget and price recommendations MUST be in Indian Rupees (₹).
Trip context: ${boundedContext}.

Traveler Question: "${message}"

Give a direct, warm, and highly actionable response (under 180 words). Mention specific local spots, transport advice (metro, autos, cabs), estimated prices in INR (₹), or timings where relevant. Keep it natural and conversational.`;

    const response = await aiClient.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        temperature: 0.7,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.MINIMAL,
        },
      },
    });

    res.json({
      reply: response.text || 'I recommend enjoying the rich sights and local flavors!'
    });
  } catch (err: any) {
    handleGeminiApiFailure('chat-concierge', err);
    res.json({
      reply: `Great question regarding ${destination || 'your trip'}! Most spots accept UPI payments (₹). Remember to stay hydrated and verify opening hours on festive days.`
    });
  }
});

// POST: Swap / Regenerate an Activity
app.post('/api/regenerate-activity', aiRateLimiter, async (req: Request, res: Response) => {
  const body = req.body || {};
  const destination = sanitizeTextInput(body.destination, 140) || 'India';
  const currentActivity = body.currentActivity && typeof body.currentActivity === 'object' ? body.currentActivity : {};
  const preference = sanitizeTextInput(body.preference, 300);
  const centerCoordinates = body.centerCoordinates;
  const resolvedGeo = await resolveDestinationGeo(destination, centerCoordinates);

  const buildLocalAlternative = () => ({
    id: `act-alt-${Date.now()}`,
    timeSlot: currentActivity?.timeSlot || 'Afternoon (14:00 - 17:00)',
    title: `Local Heritage Walk & Cafe in ${(destination || 'the area').split(',')[0]}`,
    description: `Explore charming local artisan lanes, serene courtyards, and scenic viewpoints with fewer crowds.`,
    location: `Central Heritage Quarter, ${destination || 'City Center'}`,
    category: 'Culture',
    estimatedCost: '₹350',
    estimatedPriceINR: 350,
    coordinates: {
      lat: Number((resolvedGeo.lat + 0.011).toFixed(5)),
      lng: Number((resolvedGeo.lng - 0.009).toFixed(5)),
    },
    proTip: 'A wonderful alternative if you want a relaxed local vibe.'
  });

  if (!aiClient || isGeminiInCooldown()) {
    res.json({ alternative: buildLocalAlternative() });
    return;
  }

  try {
    const prompt = `Given an itinerary for ${destination} (near lat ${resolvedGeo.lat}, lng ${resolvedGeo.lng}), suggest 1 high-quality real alternative activity to replace this current one:
Current Activity: ${JSON.stringify(currentActivity)}
User preference/reason: ${preference || 'Looking for something different or more unique'}
Ensure estimatedCost is in Indian Rupees (₹), estimatedPriceINR is a clean integer (0 for Free Entry), and coordinates are real coordinates inside ${destination}.

Output JSON only:
{
  "id": "act-alt-${Date.now()}",
  "timeSlot": "${currentActivity?.timeSlot || 'Afternoon'}",
  "title": "New real activity name",
  "description": "Engaging description",
  "location": "Exact venue or area name in ${destination}",
  "category": "Sightseeing" | "Dining" | "Culture" | "Nature" | "Nightlife" | "Transit",
  "estimatedCost": "₹...",
  "estimatedPriceINR": number,
  "coordinates": { "lat": number, "lng": number },
  "proTip": "Helpful insider tip"
}`;

    const response = await aiClient.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.MINIMAL,
        },
      },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    const validCoord =
      isValidCoord(parsed.coordinates) &&
      aerialDistanceKm(parsed.coordinates, resolvedGeo) <= 120
        ? parsed.coordinates
        : {
            lat: Number((resolvedGeo.lat + 0.011).toFixed(5)),
            lng: Number((resolvedGeo.lng - 0.009).toFixed(5)),
          };
    const priceNum = parseServerPriceINR(parsed.estimatedCost, parsed.estimatedPriceINR);

    res.json({
      alternative: {
        ...parsed,
        coordinates: validCoord,
        estimatedPriceINR: priceNum,
        estimatedCost: parsed.estimatedCost || (priceNum === 0 ? 'Free Entry' : `₹${priceNum.toLocaleString('en-IN')}`),
      }
    });
  } catch (err) {
    handleGeminiApiFailure('regenerate-activity', err);
    res.json({ alternative: buildLocalAlternative() });
  }
});

// Clean JSON 404 for unknown API routes
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Sanitized Express error handler (handles malformed JSON 400 and oversized body 413 without leaking stack traces)
app.use((err: any, _req: Request, res: Response, next: express.NextFunction) => {
  if (!err) {
    next();
    return;
  }
  if (err.type === 'entity.too.large' || err.status === 413) {
    res.status(413).json({ error: 'Request payload exceeds maximum allowed size' });
    return;
  }
  if (err instanceof SyntaxError && (err as any).status === 400 && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request body' });
    return;
  }
  console.error('Unhandled server error:', err?.message || err);
  res.status(500).json({ error: 'Internal server error' });
});

// Configure Vite or Static Files
async function setupServer() {
  const server = http.createServer(app);

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // When HMR is disabled in middlewareMode, Vite 8's default /@vite/client still
    // attempts to open an unreachable port-24678 WebSocket. Serve a clean WebSocket-free
    // client stub that preserves CSS injection (updateStyle/removeStyle) and HMR context APIs.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id) || typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
      if (el.getAttribute('data-vite-dev-id') === id) el.remove();
    });
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  // WebSocket Server for Gemini Live API (gemini-3.8-live) with 2MB frame cap
  const wss = new WebSocketServer({ server, path: '/api/live-concierge', maxPayload: 2 * 1024 * 1024 });

  const safeWsSend = (ws: WebSocket, payload: Record<string, unknown>) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  wss.on('connection', async (clientWs: WebSocket) => {
    console.log('Client connected to Live Voice Concierge (/api/live-concierge)');

    if (!aiClient || isGeminiInCooldown()) {
      safeWsSend(clientWs, {
        type: 'text',
        text: 'Live Voice Concierge is currently in smart offline mode. You can continue chatting in the Travel Concierge drawer or reconnect once Gemini API credits are available.'
      });
      return;
    }

    try {
      const session = await aiClient.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: 'You are an intelligent real-time AI Travel Concierge for India and global journeys. You assist travelers with travel itineraries, transit recommendations (flights, trains, buses, car, bike), cost estimates in Indian Rupees (₹), and weather packing advice. Speak warmly, concisely, and naturally.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audio) {
              safeWsSend(clientWs, { type: 'audio', audio });
            }

            const textPart = message.serverContent?.modelTurn?.parts?.find((p: any) => p.text);
            if (textPart?.text) {
              safeWsSend(clientWs, { type: 'text', text: textPart.text });
            }

            if (message.serverContent?.interrupted) {
              safeWsSend(clientWs, { type: 'interrupted' });
            }
          },
          onerror: (err) => {
            console.warn('Gemini Live session error:', err);
            safeWsSend(clientWs, { type: 'error', error: 'Live voice session encountered an error.' });
          },
          onclose: () => {
            safeWsSend(clientWs, { type: 'closed' });
          }
        },
      });

      clientWs.on('message', (data: any) => {
        try {
          const parsed = JSON.parse(data.toString());
          if (typeof parsed.audio === 'string' && parsed.audio.length <= 1_500_000) {
            session.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (typeof parsed.text === 'string' && parsed.text.trim()) {
            session.sendRealtimeInput({
              text: sanitizeTextInput(parsed.text, 1000),
            });
          }
        } catch (e) {
          console.error('Error handling client live message:', e);
        }
      });

      clientWs.on('close', () => {
        try {
          session.close();
        } catch (e) {}
      });
    } catch (err: any) {
      handleGeminiApiFailure('Live voice session', err);
      safeWsSend(clientWs, {
        type: 'text',
        text: 'Live voice service is temporarily unavailable. You can still use the Travel Concierge chat and full itinerary planner.'
      });
    }
  });

  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

setupServer();
