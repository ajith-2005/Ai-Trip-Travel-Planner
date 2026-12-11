import React, { useState } from 'react';
import { TripPlan } from '../types';
import { 
  X, 
  Printer, 
  Copy, 
  Download, 
  Upload, 
  Check, 
  FileText, 
  Terminal, 
  Laptop, 
  ExternalLink,
  Play
} from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: TripPlan;
  onImportTrip: (imported: TripPlan) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  trip,
  onImportTrip
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'localhost'>('export');
  const [copied, setCopied] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [importError, setImportError] = useState('');

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const generateMarkdownSummary = () => {
    let md = `# ${trip.title || trip.destination}\n\n`;
    md += `**Destination:** ${trip.destination}\n`;
    md += `**Duration:** ${trip.daysCount} Days | **Style:** ${trip.travelStyle} | **Pace:** ${trip.pace}\n`;
    md += `**Budget:** ₹${trip.budgetBreakdown?.estimatedTotal?.toLocaleString('en-IN') || 0} (${trip.budgetLevel})\n\n`;
    if (trip.originCity && trip.intercityTransit) {
      md += `**Route:** From ${trip.originCity} to ${trip.destination} (~${trip.intercityTransit.distanceKm} km)\n\n`;
    }
    md += `### Summary\n${trip.destinationSummary}\n\n`;
    md += `### Day-by-Day Itinerary\n`;

    trip.days.forEach(day => {
      md += `\n#### Day ${day.dayNumber}: ${day.theme}\n`;
      day.activities.forEach(act => {
        md += `- **${act.timeSlot} - ${act.title}** (${act.category}) [${act.estimatedCost}]\n`;
        md += `  *Location:* ${act.location}\n`;
        md += `  *Description:* ${act.description}\n`;
        if (act.proTip) md += `  *Pro Tip:* ${act.proTip}\n`;
      });
    });

    if (trip.famousMustVisitPlaces && trip.famousMustVisitPlaces.length > 0) {
      md += `\n### Confirmed Must-Visit Famous Places\n`;
      trip.famousMustVisitPlaces.forEach(p => {
        md += `- [${p.confirmedVisit ? 'x' : ' '}] **${p.name}** (${p.category}) - ${p.estimatedCostINR} | Best: ${p.bestTimeToVisit}\n`;
      });
    }

    md += `\n### Packing Checklist\n`;
    trip.packingCategories.forEach(cat => {
      md += `\n**${cat.name}**\n`;
      cat.items.forEach(item => {
        md += `- [${item.packed ? 'x' : ' '}] ${item.text}\n`;
      });
    });

    return md;
  };

  const handleCopyMarkdown = () => {
    const text = generateMarkdownSummary();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyLocalhostCmd = () => {
    const cmd = `cd /d D:\\AISMARTTRAVELPLANNER-main\nnpm install\nnpm run dev`;
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const handleDownloadJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(trip, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${trip.destination.replace(/[^a-zA-Z0-9]/g, '_')}_itinerary.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleDownloadBatch = () => {
    const batContent = `@echo off
title AI Smart Travel Planner - Localhost Launcher
color 0b
echo ==========================================================
echo    AI SMART TRAVEL PLANNER - LOCALHOST LAUNCHER
echo ==========================================================
echo.
if not exist "package.json" (
    echo [INFO] Looking for project folder...
    if exist "D:\\AISMARTTRAVELPLANNER-main\\package.json" (
        echo [OK] Found D:\\AISMARTTRAVELPLANNER-main! Switching to project folder...
        cd /d "D:\\AISMARTTRAVELPLANNER-main"
    ) else (
        echo [ERROR] package.json not found in %CD% or D:\\AISMARTTRAVELPLANNER-main!
        echo Please place this run_localhost.bat inside your project folder and re-run.
        pause
        exit /b 1
    )
)
echo Working in: %CD%
if not exist "node_modules\\" (
    echo Installing dependencies...
    call npm install
)
echo Starting server at http://localhost:3000 ...
start http://localhost:3000
call npm run dev
pause
`;
    const dataStr = 'data:text/plain;charset=utf-8,' + encodeURIComponent(batContent);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'run_localhost.bat');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], 'UTF-8');
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed && parsed.destination && parsed.days) {
            onImportTrip(parsed);
            onClose();
          } else {
            setImportError('Invalid itinerary file format.');
          }
        } catch (err) {
          setImportError('Failed to parse JSON file.');
        }
      };
    }
  };

  return (
    <div
      data-testid="export-modal"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-800">Export, Share & Localhost</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch between Export and Localhost guide */}
        <div className="flex rounded-xl bg-slate-100 p-1 mb-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${
              activeTab === 'export' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Share & Export Trip
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('localhost')}
            className={`flex-1 py-1.5 rounded-lg text-center transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'localhost' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Laptop className="w-3.5 h-3.5 text-sky-600" />
            <span>Run on Localhost</span>
          </button>
        </div>

        {importError && (
          <div className="mb-4 p-2.5 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">
            {importError}
          </div>
        )}

        {activeTab === 'export' ? (
          <div className="space-y-3">
            {/* Print / Save to PDF */}
            <button
              type="button"
              data-testid="export-print-btn"
              onClick={handlePrint}
              className="w-full p-3 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 flex items-center justify-between text-left transition group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center group-hover:bg-sky-600 group-hover:text-white transition">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-800">Print or Save as PDF</div>
                  <div className="text-xs text-slate-500">Clean, printer-formatted multi-page travel guide</div>
                </div>
              </div>
            </button>

            {/* Copy to Clipboard */}
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="w-full p-3 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 flex items-center justify-between text-left transition group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition">
                  {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-800">
                    {copied ? 'Copied to Clipboard!' : 'Copy Itinerary Text / Markdown (₹)'}
                  </div>
                  <div className="text-xs text-slate-500">Perfect for WhatsApp, Notion, or emailing friends</div>
                </div>
              </div>
            </button>

            {/* Download JSON Backup */}
            <button
              type="button"
              data-testid="export-json-btn"
              onClick={handleDownloadJSON}
              className="w-full p-3 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 flex items-center justify-between text-left transition group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-800">Download Trip Backup (.json)</div>
                  <div className="text-xs text-slate-500">Full structured file to backup or restore anytime</div>
                </div>
              </div>
            </button>

            {/* Import JSON */}
            <div className="pt-2 border-t border-slate-100">
              <label className="w-full p-3 rounded-xl border border-dashed border-slate-300 hover:border-slate-400 hover:bg-slate-50 flex items-center justify-between cursor-pointer transition">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-800">Import Itinerary File</div>
                    <div className="text-xs text-slate-500">Upload a previously saved .json trip file</div>
                  </div>
                </div>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-slate-900 text-slate-100 p-4 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>D:\AISMARTTRAVELPLANNER-main</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLocalhostCmd}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-2xs font-semibold text-slate-200 transition cursor-pointer"
                >
                  {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCmd ? 'Copied!' : 'Copy Commands'}</span>
                </button>
              </div>

              <pre className="font-mono text-xs text-sky-300 leading-relaxed overflow-x-auto p-2 bg-slate-950/70 rounded-lg">
{`cd /d D:\\AISMARTTRAVELPLANNER-main
npm install
npm run dev`}
              </pre>
              <div className="text-2xs text-slate-400 pt-1">
                Server will automatically launch at <strong className="text-white">http://localhost:3000</strong>
              </div>
            </div>

            {/* Note on Downloads folder error */}
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-bold text-amber-950 flex items-center gap-1.5">
                <span>⚠️ Note on running from Downloads folder:</span>
              </div>
              <p className="text-2xs text-amber-800 leading-relaxed">
                If you get <code>ENOENT: no such file or directory, open &apos;C:\Users\HP\Downloads\package.json&apos;</code>, move <strong>run_localhost.bat</strong> into your project folder <strong>D:\AISMARTTRAVELPLANNER-main</strong> and double-click it there!
              </p>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="space-y-2 text-xs text-slate-600">
              <div className="font-semibold text-slate-800">Running on your computer:</div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 leading-relaxed">
                <li>Open <strong>Command Prompt</strong> or <strong>PowerShell</strong> on your Windows PC.</li>
                <li>Switch to your D: drive project folder: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-800 font-semibold">cd /d D:\AISMARTTRAVELPLANNER-main</code></li>
                <li>Run <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-800">npm install</code> to download packages.</li>
                <li>Run <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-800">npm run dev</code> to start the server.</li>
                <li>Open your browser to <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-sky-700 font-bold">http://localhost:3000</code>.</li>
              </ol>
            </div>

            {/* 1-Click Batch File Download */}
            <button
              type="button"
              onClick={handleDownloadBatch}
              className="w-full p-3 rounded-xl border border-sky-200 bg-sky-50/80 hover:bg-sky-100 text-sky-900 flex items-center justify-between text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center">
                  <Play className="w-4 h-4 fill-white" />
                </div>
                <div>
                  <div className="text-xs font-bold">Download run_localhost.bat</div>
                  <div className="text-2xs text-sky-700">Double-click on Windows to start localhost in 1-click!</div>
                </div>
              </div>
              <Download className="w-4 h-4 text-sky-600" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
