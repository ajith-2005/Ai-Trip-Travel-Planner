import React, { useState, useEffect } from 'react';
import { TripPlan, CityPreset, AuthUser, AppPlatform } from './types';
import {
  getSavedTrips,
  replaceAllSavedTrips,
  saveTrip,
  deleteTrip,
  getActiveTripId,
  setActiveTripId,
  INITIAL_SAMPLE_TRIP,
} from './utils/storage';
import {
  detectAppPlatform,
  fetchUserTripsFromServer,
  logoutSession,
  syncUserTripsToServer,
  verifyActiveSession,
} from './utils/auth';
import { AuthScreen } from './components/AuthScreen';
import { AppWebPortalModal } from './components/AppWebPortalModal';
import { Header } from './components/Header';
import { ItineraryView } from './components/ItineraryView';
import { PackingListView } from './components/PackingListView';
import { BudgetView } from './components/BudgetView';
import { LocalGuideView } from './components/LocalGuideView';
import { TransitBreakdownView } from './components/TransitBreakdownView';
import { TripGeneratorModal } from './components/TripGeneratorModal';
import { CityExplorerModal } from './components/CityExplorerModal';
import { ExportModal } from './components/ExportModal';
import { AIConciergeDrawer } from './components/AIConciergeDrawer';
import { LiveVoiceModal } from './components/LiveVoiceModal';
import { AudioTranscriberModal } from './components/AudioTranscriberModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  Calendar,
  Luggage,
  Wallet,
  BookOpen,
  Sparkles,
  Plus,
  Building2,
  MapPin,
  Navigation,
  Radio,
  Mic
} from 'lucide-react';

type TabType = 'itinerary' | 'transit' | 'packing' | 'budget' | 'guide';

export default function App() {
  const [platform] = useState<AppPlatform>(() => detectAppPlatform());
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [savedTrips, setSavedTrips] = useState<TripPlan[]>([]);
  const [currentTrip, setCurrentTrip] = useState<TripPlan | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('itinerary');

  // Modals
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [isCityExplorerOpen, setIsCityExplorerOpen] = useState(false);
  const [selectedCityForPlan, setSelectedCityForPlan] = useState<CityPreset | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isConciergeOpen, setIsConciergeOpen] = useState(false);
  const [isLiveVoiceOpen, setIsLiveVoiceOpen] = useState(false);
  const [isTranscriberOpen, setIsTranscriberOpen] = useState(false);
  const [isAppWebHubOpen, setIsAppWebHubOpen] = useState(false);

  // Verify active login session on mount
  useEffect(() => {
    let cancelled = false;
    verifyActiveSession().then((user) => {
      if (!cancelled) {
        setCurrentUser(user);
        setAuthChecking(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load per-user trips when authenticated
  useEffect(() => {
    if (!currentUser) {
      setSavedTrips([]);
      setCurrentTrip(null);
      return;
    }

    let cancelled = false;
    const userId = currentUser.id;

    const loadTrips = async () => {
      let trips = getSavedTrips(userId);
      const serverTrips = await fetchUserTripsFromServer();
      if (cancelled) return;

      if (serverTrips && serverTrips.length > 0) {
        trips = serverTrips;
        replaceAllSavedTrips(trips, userId);
      } else if (trips.length === 0) {
        saveTrip(INITIAL_SAMPLE_TRIP, userId);
        trips = [INITIAL_SAMPLE_TRIP];
        void syncUserTripsToServer(trips);
      } else {
        void syncUserTripsToServer(trips);
      }

      setSavedTrips(trips);
      const activeId = getActiveTripId(userId);
      const found = trips.find(t => t.id === activeId) || trips[0] || null;
      setCurrentTrip(found);
    };

    void loadTrips();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const handleLogout = async () => {
    await logoutSession();
    setCurrentUser(null);
    setSavedTrips([]);
    setCurrentTrip(null);
    setIsConciergeOpen(false);
  };

  const handleSelectTrip = (tripId: string) => {
    const trip = savedTrips.find(t => t.id === tripId);
    if (trip && currentUser) {
      setCurrentTrip(trip);
      setActiveTripId(trip.id, currentUser.id);
    }
  };

  const handleUpdateTrip = (updated: TripPlan) => {
    if (!currentUser) return;
    saveTrip(updated, currentUser.id);
    setCurrentTrip(updated);
    setSavedTrips(prev => {
      const next = prev.map(t => (t.id === updated.id ? updated : t));
      void syncUserTripsToServer(next);
      return next;
    });
  };

  const handleTripGenerated = (newTrip: TripPlan) => {
    if (!currentUser) return;
    saveTrip(newTrip, currentUser.id);
    setCurrentTrip(newTrip);
    setSavedTrips(prev => {
      const next = [newTrip, ...prev];
      void syncUserTripsToServer(next);
      return next;
    });
    setActiveTab('itinerary');
  };

  const handleDeleteTrip = (tripId: string) => {
    if (!currentUser) return;
    const updated = deleteTrip(tripId, currentUser.id);
    setSavedTrips(updated);
    void syncUserTripsToServer(updated);
    if (currentTrip?.id === tripId) {
      setCurrentTrip(updated[0] || null);
    }
  };

  const handleImportTrip = (imported: TripPlan) => {
    if (!currentUser) return;
    const withId: TripPlan = {
      ...imported,
      id: `trip-import-${Date.now()}`
    };
    saveTrip(withId, currentUser.id);
    setCurrentTrip(withId);
    setSavedTrips(prev => {
      const next = [withId, ...prev];
      void syncUserTripsToServer(next);
      return next;
    });
    setActiveTab('itinerary');
  };

  const handlePickCityFromExplorer = (city: CityPreset) => {
    setSelectedCityForPlan(city);
    setIsCityExplorerOpen(false);
    setIsGeneratorOpen(true);
  };

  const handlePlanTripFromVoice = (transcript: string) => {
    // Open generator modal with voice transcript as context
    setIsGeneratorOpen(true);
  };

  // Packing stats
  const totalPackingItems = currentTrip?.packingCategories.reduce((acc, cat) => acc + cat.items.length, 0) || 0;
  const packedPackingItems = currentTrip?.packingCategories.reduce((acc, cat) => acc + cat.items.filter(i => i.packed).length, 0) || 0;

  if (authChecking) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center text-white gap-3">
        <div className="w-10 h-10 rounded-xl bg-sky-600/30 border border-sky-400/40 flex items-center justify-center animate-pulse">
          <Sparkles className="w-5 h-5 text-sky-300" />
        </div>
        <p className="text-sm font-medium text-sky-200">Checking travel session...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        platform={platform}
        onAuthenticated={(user) => {
          setCurrentUser(user);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-sky-500 selection:text-white overflow-x-clip">
      {/* Top Header */}
      <Header
        currentTrip={currentTrip}
        savedTrips={savedTrips}
        onSelectTrip={handleSelectTrip}
        onOpenNewTripModal={() => {
          setSelectedCityForPlan(null);
          setIsGeneratorOpen(true);
        }}
        onOpenCityExplorer={() => setIsCityExplorerOpen(true)}
        onOpenExportModal={() => setIsExportOpen(true)}
        onToggleConcierge={() => setIsConciergeOpen(!isConciergeOpen)}
        isConciergeOpen={isConciergeOpen}
        onDeleteTrip={handleDeleteTrip}
        onOpenLiveVoice={() => setIsLiveVoiceOpen(true)}
        onOpenTranscriber={() => setIsTranscriberOpen(true)}
        currentUser={currentUser}
        platform={platform}
        onLogout={handleLogout}
        onOpenAppWebHub={() => setIsAppWebHubOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Tab Navigation Controls */}
        {currentTrip ? (
          <>
            <div className="flex items-center gap-2 max-w-full border-b border-slate-200 overflow-x-auto no-print pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveTab('itinerary')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs sm:text-sm border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'itinerary'
                    ? 'border-sky-600 text-sky-700 bg-sky-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>Daily Itinerary & Map</span>
                <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  {currentTrip.days.length} Days
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('transit')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs sm:text-sm border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'transit'
                    ? 'border-sky-600 text-sky-700 bg-sky-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Navigation className="w-4 h-4 text-emerald-600" />
                <span>Travel Route (Flight/Train/Bus/Car/Bike)</span>
                {currentTrip.intercityTransit && (
                  <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    ~{currentTrip.intercityTransit.distanceKm} km
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('packing')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs sm:text-sm border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'packing'
                    ? 'border-sky-600 text-sky-700 bg-sky-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Luggage className="w-4 h-4" />
                <span>Packing Checklist</span>
                <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  {packedPackingItems}/{totalPackingItems} packed
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('budget')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs sm:text-sm border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'budget'
                    ? 'border-sky-600 text-sky-700 bg-sky-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Wallet className="w-4 h-4" />
                <span>Budget & Expense Log</span>
                <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ₹{currentTrip.budgetBreakdown?.estimatedTotal?.toLocaleString('en-IN') || '31,000'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('guide')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs sm:text-sm border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'guide'
                    ? 'border-sky-600 text-sky-700 bg-sky-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Local Guide & Etiquette</span>
              </button>
            </div>

            {/* Active Tab Views */}
            <div className="pt-2">
              {activeTab === 'itinerary' && (
                <ItineraryView
                  trip={currentTrip}
                  onUpdateTrip={handleUpdateTrip}
                />
              )}

              {activeTab === 'transit' && (
                <TransitBreakdownView
                  trip={currentTrip}
                  onUpdateTrip={handleUpdateTrip}
                />
              )}

              {activeTab === 'packing' && (
                <PackingListView
                  trip={currentTrip}
                  onUpdateTrip={handleUpdateTrip}
                />
              )}

              {activeTab === 'budget' && (
                <BudgetView
                  trip={currentTrip}
                  onUpdateTrip={handleUpdateTrip}
                />
              )}

              {activeTab === 'guide' && (
                <LocalGuideView trip={currentTrip} />
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 p-8 space-y-4">
            <div className="w-16 h-16 rounded-full bg-sky-50 text-sky-600 mx-auto flex items-center justify-center">
              <Calendar className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800">No Trips Currently Open</h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto">
              Plan your travel anywhere in India or across the globe in Indian Rupees (₹) with route maps and price estimations.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsLiveVoiceOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-900 to-slate-900 text-white font-semibold text-sm shadow-md hover:from-indigo-800 hover:to-slate-800 transition cursor-pointer"
                title="Start voice conversation with gemini-3.8-live"
              >
                <Radio className="w-4 h-4 text-indigo-400 animate-pulse" />
                <span>Live Voice Concierge</span>
              </button>
              <button
                type="button"
                onClick={() => setIsTranscriberOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-sky-300 bg-sky-50 text-sky-800 font-semibold text-sm hover:bg-sky-100 transition cursor-pointer"
                title="Transcribe speech with gemini-3.5-transcribe"
              >
                <Mic className="w-4 h-4 text-sky-600" />
                <span>Transcribe Speech</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCityExplorerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-sky-600" />
                <span>Explore Cities</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCityForPlan(null);
                  setIsGeneratorOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white font-semibold text-sm shadow-md hover:bg-sky-700 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Plan New Trip</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400 no-print">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="font-semibold text-slate-700">AI Smart Travel Planner</span>
            <span>• Built for Indian & Global Cities in ₹ INR</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-500">
            <span>Leaflet Route Maps</span>
            <span>• Itemized Price Estimates</span>
            <span>• Packing Checklists</span>
          </div>
        </div>
      </footer>

      {/* City Explorer Modal */}
      <CityExplorerModal
        isOpen={isCityExplorerOpen}
        onClose={() => setIsCityExplorerOpen(false)}
        onSelectCity={handlePickCityFromExplorer}
      />

      {/* AI Concierge Drawer */}
      {currentTrip && (
        <AIConciergeDrawer
          isOpen={isConciergeOpen}
          onClose={() => setIsConciergeOpen(false)}
          trip={currentTrip}
          onOpenLiveVoice={() => setIsLiveVoiceOpen(true)}
        />
      )}

      {/* Trip Generator Modal */}
      <TripGeneratorModal
        isOpen={isGeneratorOpen}
        onClose={() => {
          setIsGeneratorOpen(false);
          setSelectedCityForPlan(null);
        }}
        onTripGenerated={handleTripGenerated}
        onOpenCityExplorer={() => {
          setIsGeneratorOpen(false);
          setIsCityExplorerOpen(true);
        }}
        initialCity={selectedCityForPlan}
        onOpenLiveVoice={() => setIsLiveVoiceOpen(true)}
        onOpenTranscriber={() => setIsTranscriberOpen(true)}
      />

      {/* Export / Share Modal */}
      {currentTrip && (
        <ExportModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          trip={currentTrip}
          onImportTrip={handleImportTrip}
        />
      )}

      {/* Live Voice Concierge Modal (gemini-3.8-live) */}
      <LiveVoiceModal
        isOpen={isLiveVoiceOpen}
        onClose={() => setIsLiveVoiceOpen(false)}
        destination={currentTrip?.destination || 'India'}
        onPlanTripFromVoice={handlePlanTripFromVoice}
      />

      {/* Audio Transcriber Modal (gemini-3.5-transcribe) */}
      <AudioTranscriberModal
        isOpen={isTranscriberOpen}
        onClose={() => setIsTranscriberOpen(false)}
        onPlanTripFromTranscript={handlePlanTripFromVoice}
      />

      {/* App & Web Applications Hub Modal */}
      <AppWebPortalModal
        isOpen={isAppWebHubOpen}
        onClose={() => setIsAppWebHubOpen(false)}
        platform={platform}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
