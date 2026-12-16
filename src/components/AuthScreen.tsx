import React, { useState } from 'react';
import {
  Compass,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Sparkles,
  Globe,
  Monitor,
  Smartphone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { AppPlatform, AuthUser } from '../types';
import {
  getPlatformLabel,
  loginWithCredentials,
  registerWithCredentials,
} from '../utils/auth';
import { AppWebPortalModal } from './AppWebPortalModal';

interface AuthScreenProps {
  platform: AppPlatform;
  onAuthenticated: (user: AuthUser) => void;
}

const DEMO_EMAIL = 'traveler@smartplanner.in';
const DEMO_PASS = 'Travel@2026';

export const AuthScreen: React.FC<AuthScreenProps> = ({ platform, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredOrigin, setPreferredOrigin] = useState('Hyderabad, Telangana, India');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isHubOpen, setIsHubOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const response =
        mode === 'login'
          ? await loginWithCredentials(trimmedEmail, password)
          : await registerWithCredentials({
              name: name.trim(),
              email: trimmedEmail,
              password,
              preferredOrigin: preferredOrigin.trim(),
            });
      onAuthenticated(response.user);
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setMode('login');
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASS);
    setError(null);
    setLoading(true);
    try {
      const response = await loginWithCredentials(DEMO_EMAIL, DEMO_PASS);
      onAuthenticated(response.user);
    } catch (err: any) {
      setError(err?.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  const PlatformIcon =
    platform === 'desktop-app'
      ? Monitor
      : platform === 'mobile-pwa' || platform === 'android-app'
      ? Smartphone
      : Globe;

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-sky-950 to-indigo-950 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Top Bar */}
      <header className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-sky-500/30">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">
              AI Smart Travel Planner
            </h1>
            <p className="text-xs text-sky-200/80">
              Web Application • Desktop App • Mobile PWA
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            data-testid="platform-badge"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-sky-100 text-xs font-semibold backdrop-blur-xs"
          >
            <PlatformIcon className="w-3.5 h-3.5 text-sky-300" />
            <span>{getPlatformLabel(platform)}</span>
          </span>
          <button
            type="button"
            onClick={() => setIsHubOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-100 text-xs font-semibold transition cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>App & Web Access</span>
          </button>
        </div>
      </header>

      {/* Main Auth Grid */}
      <main className="max-w-6xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Value Proposition */}
        <div className="lg:col-span-6 space-y-6 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            <span>Unified Credentials Across App & Web</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Plan Intelligent Journeys Across Every Device.
          </h2>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Sign in once to manage your multi-day Indian Rupee (₹) travel itineraries, interactive Leaflet route maps, packing checklists, expense logs, and AI Voice Concierge across Web, Desktop, and Mobile apps.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {[
              'Synced personal trip itineraries',
              '5-mode transit cost calculator',
              'Offline-ready PWA & Desktop App',
              'Salted scrypt credential security',
            ].map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10 text-xs sm:text-sm text-slate-200"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>

          {/* Demo Account Quick Info */}
          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Demo Traveler Credentials
              </div>
              <button
                type="button"
                data-testid="demo-login-btn"
                onClick={handleDemoLogin}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Instant Demo Login</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="px-3 py-2 rounded-lg bg-slate-950/60 border border-white/10 font-mono text-sky-100">
                Email: {DEMO_EMAIL}
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-950/60 border border-white/10 font-mono text-sky-100">
                Password: {DEMO_PASS}
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Form Card */}
        <div className="lg:col-span-6">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-8 max-w-md mx-auto w-full space-y-6">
            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                data-testid="auth-tab-login"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LogIn className="w-4 h-4 text-sky-600" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                data-testid="auth-tab-register"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserPlus className="w-4 h-4 text-indigo-600" />
                <span>Create Account</span>
              </button>
            </div>

            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Welcome Back, Traveler' : 'Create Your Travel Account'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {mode === 'login'
                  ? 'Sign in with your email and password credentials.'
                  : 'Register once to use both the Web Application and Desktop/Mobile Apps.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                data-testid="auth-error"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      autoComplete="name"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 text-sm text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="traveler@smartplanner.in"
                    autoComplete="email"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 text-sm text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="auth-confirm-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-confirm-password"
                        name="confirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        autoComplete="new-password"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 text-sm text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-origin" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Home City (Optional)
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-origin"
                        name="preferredOrigin"
                        type="text"
                        value={preferredOrigin}
                        onChange={(e) => setPreferredOrigin(e.target.value)}
                        placeholder="Hyderabad, Telangana, India"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 text-sm text-slate-900"
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                data-testid="auth-submit-btn"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-bold text-sm shadow-lg shadow-sky-600/25 transition cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === 'login' ? (
                  <LogIn className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {loading
                    ? 'Authenticating...'
                    : mode === 'login'
                    ? 'Sign In to Planner'
                    : 'Create Account & Continue'}
                </span>
              </button>
            </form>

            {mode === 'login' && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Need an account?</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
                >
                  Create Free Account →
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-center text-xs text-slate-400">
        AI Smart Travel Planner • Secure Session Authentication • Works on Web, Desktop App & Mobile App
      </footer>

      <AppWebPortalModal
        isOpen={isHubOpen}
        onClose={() => setIsHubOpen(false)}
        platform={platform}
      />
    </div>
  );
};
