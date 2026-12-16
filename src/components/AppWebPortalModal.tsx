import React, { useState } from 'react';
import {
  X,
  Globe,
  Monitor,
  Smartphone,
  Check,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { AppPlatform } from '../types';
import { getApiBaseUrl, getPlatformLabel, setApiBaseUrl } from '../utils/auth';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AppWebPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  platform: AppPlatform;
}

export const AppWebPortalModal: React.FC<AppWebPortalModalProps> = ({
  isOpen,
  onClose,
  platform,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl() || 'http://10.0.2.2:3000');
  const [serverSaved, setServerSaved] = useState(false);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="App and Web Applications Hub"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Globe className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">App & Web Applications</h2>
              <p className="text-xs text-sky-200">
                Active mode: <span className="font-semibold text-white">{getPlatformLabel(platform)}</span> • Unified login & synced trips
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Your login credentials and saved trips sync automatically across the <strong>Web Application</strong>, <strong>Desktop App</strong>, and <strong>Mobile App</strong>.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Web Application Card */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
                    <Globe className="w-5 h-5" />
                  </div>
                  {platform === 'web' && (
                    <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-sky-600 text-white">
                      Active
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Web Application</h3>
                <p className="text-xs text-slate-600">
                  Run in Chrome, Edge, or Safari via Express + Vite server.
                </p>
                <code className="block text-2xs font-mono bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700 truncate">
                  {appUrl}
                </code>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('web-url', appUrl)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  {copiedKey === 'web-url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'web-url' ? 'Copied' : 'Copy URL'}</span>
                </button>
                {window.desktopApp?.openInBrowser && (
                  <button
                    type="button"
                    onClick={() => window.desktopApp?.openInBrowser?.(appUrl)}
                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                    title="Open Web App in Default Browser"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Desktop App (Electron) Card */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <Monitor className="w-5 h-5" />
                  </div>
                  {platform === 'desktop-app' && (
                    <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                      Active
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Desktop App (Electron)</h3>
                <p className="text-xs text-slate-600">
                  Dedicated Windows/Mac/Linux desktop window using <code>launch_desktop_app.bat</code>.
                </p>
                <code className="block text-2xs font-mono bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700 truncate">
                  npm run app:start
                </code>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('desktop-cmd', 'npm run app:start')}
                className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold transition cursor-pointer"
              >
                {copiedKey === 'desktop-cmd' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'desktop-cmd' ? 'Command Copied' : 'Copy Launch Command'}</span>
              </button>
            </div>

            {/* Mobile App (PWA & Android Capacitor) Card */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  {(platform === 'mobile-pwa' || platform === 'android-app') && (
                    <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                      Active
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Mobile App (PWA / Android)</h3>
                <p className="text-xs text-slate-600">
                  Installable offline Mobile PWA or bundle for Android via Capacitor.
                </p>
                <code className="block text-2xs font-mono bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700 truncate">
                  npm run mobile:sync
                </code>
              </div>
              {isInstallable && !isInstalled ? (
                <button
                  type="button"
                  onClick={() => install()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install App Now</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCopy('mobile-cmd', 'npm run mobile:sync')}
                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition cursor-pointer"
                >
                  {copiedKey === 'mobile-cmd' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {isIOS
                      ? 'Safari: Share → Add to Home'
                      : copiedKey === 'mobile-cmd'
                      ? 'Command Copied'
                      : 'Copy Mobile Sync Cmd'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile App Backend Server Connection Setting */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  Mobile / Native App Backend URL
                </h4>
                <p className="text-2xs text-slate-500">
                  Used by the Android Capacitor app to sync login & trips (default Emulator host: <code>http://10.0.2.2:3000</code>).
                </p>
              </div>
              {serverSaved && (
                <span className="text-2xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Saved
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="http://10.0.2.2:3000"
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-800"
              />
              <button
                type="button"
                onClick={() => {
                  setApiBaseUrl(serverUrl);
                  setServerSaved(true);
                  setTimeout(() => setServerSaved(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Save URL
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
