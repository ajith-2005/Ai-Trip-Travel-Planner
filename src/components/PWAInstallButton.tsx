import React, { useState } from 'react';
import { Smartphone, X, Share, Monitor, Check, Copy, ExternalLink } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
        title="Install AI Smart Travel Planner as a standalone Desktop or Mobile App"
      >
        <Smartphone className="w-3.5 h-3.5 text-sky-600" />
        <span className="hidden md:inline">Install</span>
        <span>App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Install as Standalone App</h3>
                  <p className="text-2xs text-slate-500">Works offline on Android, iPhone, Windows & Mac</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Direct Web App URL */}
            {appUrl && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">
                  Live Web App Link
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs font-mono text-slate-700 truncate bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                    {appUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:text-sky-800"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in full browser tab to enable 1-click install</span>
                </a>
              </div>
            )}

            {isIOS ? (
              <div className="space-y-2 text-sm text-slate-600">
                <div className="font-semibold text-slate-900 text-xs uppercase tracking-wider">
                  iPhone / iPad (Safari)
                </div>
                <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm">
                  <li>
                    Open the web app link in <strong>Safari</strong>.
                  </li>
                  <li>
                    Tap the <strong className="inline-flex items-center gap-1 text-slate-900"><Share className="w-3.5 h-3.5 inline" /> Share</strong> button in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-slate-900">Add to Home Screen</strong>, then tap <strong className="text-slate-900">Add</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600">
                <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1.5">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                    <Monitor className="w-3.5 h-3.5 text-sky-600" />
                    Desktop (Chrome / Edge) & Android
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
                    <li>Open the live Web App URL in a new browser tab.</li>
                    <li>Click the <strong>Install</strong> icon in the address bar (or browser menu <strong>⋮ → Install AI Smart Travel Planner</strong>).</li>
                    <li>Launch directly from your Desktop or Home Screen like a native app.</li>
                  </ol>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                    <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                    iPhone / iPad (Safari)
                  </div>
                  <p className="text-xs text-slate-600">
                    Open the link in Safari, tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
