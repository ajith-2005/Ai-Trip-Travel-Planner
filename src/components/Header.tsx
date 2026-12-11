import React from 'react';
import { Compass, Sparkles, Plus, Share2, Printer, ChevronDown, Trash2, MapPin, Building2, Radio, Mic } from 'lucide-react';
import { TripPlan } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  currentTrip: TripPlan | null;
  savedTrips: TripPlan[];
  onSelectTrip: (tripId: string) => void;
  onOpenNewTripModal: () => void;
  onOpenCityExplorer: () => void;
  onOpenExportModal: () => void;
  onToggleConcierge: () => void;
  isConciergeOpen: boolean;
  onDeleteTrip: (tripId: string) => void;
  onOpenLiveVoice?: () => void;
  onOpenTranscriber?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTrip,
  savedTrips,
  onSelectTrip,
  onOpenNewTripModal,
  onOpenCityExplorer,
  onOpenExportModal,
  onToggleConcierge,
  isConciergeOpen,
  onDeleteTrip,
  onOpenLiveVoice,
  onOpenTranscriber,
}) => {
  const [dropdownOpen, setDropdownOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 py-2 lg:py-0 min-h-16 lg:h-16">
          {/* Logo and App Title */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-sky-500/20">
              <Compass className="w-6 h-6 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base sm:text-lg tracking-tight bg-gradient-to-r from-slate-900 via-sky-900 to-indigo-950 bg-clip-text text-transparent">
                  AI Smart Travel Planner
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ₹ INR
                </span>
              </div>
              <p className="text-2xs sm:text-xs text-slate-500 hidden sm:block">
                All Indian & Global Cities • Route Maps • Real-Time Price Estimates
              </p>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 lg:gap-2.5">
            {/* All Cities Directory Button */}
            <button
              type="button"
              onClick={onOpenCityExplorer}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
              title="Explore all Indian & world cities"
            >
              <Building2 className="w-4 h-4 text-sky-600" />
              <span className="hidden md:inline">Explore</span> Cities
            </button>

            {/* Trip Selector Dropdown */}
            {savedTrips.length > 0 && currentTrip && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-medium text-slate-700 transition cursor-pointer"
                  title="Switch saved trips"
                >
                  <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="max-w-[100px] sm:max-w-[150px] truncate">{currentTrip.destination.split(',')[0]}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white shadow-xl border border-slate-100 py-1.5 z-50 animate-in fade-in zoom-in-95">
                    <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Saved Itineraries ({savedTrips.length})
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {savedTrips.map((trip) => (
                        <div
                          key={trip.id}
                          className={`flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer ${
                            trip.id === currentTrip.id ? 'bg-sky-50/70 font-semibold text-sky-900' : 'text-slate-700'
                          }`}
                          onClick={() => {
                            onSelectTrip(trip.id);
                            setDropdownOpen(false);
                          }}
                        >
                          <div className="truncate pr-2">
                            <div className="truncate">{trip.title || trip.destination}</div>
                            <div className="text-xs text-slate-400 font-medium">
                              {trip.daysCount} Days • ₹{trip.budgetBreakdown?.estimatedTotal?.toLocaleString('en-IN') || ''}
                            </div>
                          </div>
                          {savedTrips.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteTrip(trip.id);
                              }}
                              className="p-1 hover:text-rose-600 text-slate-400 transition rounded cursor-pointer"
                              title="Delete trip"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Live Voice Button (gemini-3.8-live) */}
            {onOpenLiveVoice && (
              <button
                type="button"
                onClick={onOpenLiveVoice}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-900 to-slate-900 hover:from-indigo-800 hover:to-slate-800 text-white text-xs sm:text-sm font-semibold border border-indigo-500/30 shadow-xs shadow-indigo-500/20 transition cursor-pointer"
                title="Start Real-time Voice Call with gemini-3.8-live"
              >
                <Radio className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                <span>Live Voice</span>
                <span className="hidden xl:inline text-3xs font-bold px-1.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-300">
                  3.8 Live
                </span>
              </button>
            )}

            {/* Audio Transcriber Button (gemini-3.5-transcribe) */}
            {onOpenTranscriber && (
              <button
                type="button"
                onClick={onOpenTranscriber}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50/70 hover:bg-sky-100 text-sky-800 text-xs sm:text-sm font-semibold transition cursor-pointer"
                title="Transcribe voice or audio with gemini-3.5-transcribe"
              >
                <Mic className="w-3.5 h-3.5 text-sky-600" />
                <span className="hidden md:inline">Transcribe</span> Audio
              </button>
            )}

            {/* AI Concierge Toggle Button */}
            <button
              type="button"
              onClick={onToggleConcierge}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                isConciergeOpen
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span className="hidden sm:inline">AI</span> Concierge
            </button>

            {/* In-App PWA Install Button */}
            <PWAInstallButton />

            {/* Export / Print */}
            <button
              type="button"
              onClick={onOpenExportModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition cursor-pointer shrink-0"
              title="Export, Print or Share Itinerary"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden lg:inline">Share</span>
            </button>

            {/* New Trip Button */}
            <button
              type="button"
              onClick={onOpenNewTripModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold shadow-sm shadow-sky-600/30 transition transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Plan Trip</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
