import React, { useState, useEffect } from 'react';
import { apiUrl } from '../utils/auth';
import { 
  X, 
  Sparkles, 
  MapPin, 
  Calendar, 
  Users, 
  DollarSign, 
  Compass, 
  Utensils, 
  Heart, 
  Footprints, 
  ShieldCheck, 
  Loader2, 
  Building2, 
  Globe,
  Navigation,
  ArrowRight,
  Mic,
  Radio
} from 'lucide-react';
import { TripPlan, Coordinates, CityPreset } from '../types';
import { CITIES_DATABASE } from '../data/cities';
import { calculateIntercityTransit } from '../utils/transitCalculator';
import { getFamousPlacesForCity } from '../data/famousPlaces';
import { generateFallbackWeather } from '../utils/weatherService';
import { VoiceMicButton } from './VoiceMicButton';
import { getPartyCount, isValidCoordinate, parsePriceINR, syncTripPricing } from '../utils/pricing';

interface TripGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTripGenerated: (newTrip: TripPlan) => void;
  onOpenCityExplorer?: () => void;
  initialCity?: CityPreset | null;
  onOpenLiveVoice?: () => void;
  onOpenTranscriber?: () => void;
}

const POPULAR_INDIAN_DESTINATIONS = [
  'Jaipur, Rajasthan',
  'Hyderabad, Telangana',
  'Munnar, Kerala',
  'Goa (North & South)',
  'Delhi NCR',
  'Manali, Himachal Pradesh',
  'Varanasi, Uttar Pradesh',
  'Mumbai, Maharashtra',
  'Bengaluru, Karnataka',
  'Udaipur, Rajasthan'
];

const TRAVEL_STYLES = [
  { id: 'Cultural & Heritage', icon: Compass, label: 'Cultural & History' },
  { id: 'Foodie & Culinary', icon: Utensils, label: 'Foodie & Culinary' },
  { id: 'Nature & Adventure', icon: Footprints, label: 'Nature & Adventure' },
  { id: 'Relaxation & Luxury', icon: Heart, label: 'Relax & Luxury' },
  { id: 'Urban & Nightlife', icon: Sparkles, label: 'Urban & Nightlife' },
  { id: 'Family Fun', icon: Users, label: 'Family Friendly' }
];

const PARTY_SIZES = [
  'Solo Traveler',
  'Couple',
  'Family with Kids',
  'Group of Friends'
];

const BUDGET_LEVELS = [
  { id: 'Budget', label: 'Budget-Friendly', desc: '₹1,500 - ₹2,500/day (Hostels, public transit, street food)' },
  { id: 'Moderate', label: 'Balanced / Comfort', desc: '₹3,500 - ₹5,500/day (Heritage hotels, cabs, top monuments)' },
  { id: 'Luxury', label: 'Royal & Luxury', desc: '₹9,000+/day (5-star palaces, fine dining, private chauffeur)' }
];

const CURRENCIES = [
  { code: 'INR', label: 'Indian Rupee (₹)', symbol: '₹' },
  { code: 'USD', label: 'US Dollar ($)', symbol: '$' },
  { code: 'EUR', label: 'Euro (€)', symbol: '€' },
  { code: 'GBP', label: 'British Pound (£)', symbol: '£' },
  { code: 'AED', label: 'UAE Dirham (AED)', symbol: 'AED' }
];

export const TripGeneratorModal: React.FC<TripGeneratorModalProps> = ({
  isOpen,
  onClose,
  onTripGenerated,
  onOpenCityExplorer,
  initialCity,
  onOpenLiveVoice,
  onOpenTranscriber,
}) => {
  const [originCity, setOriginCity] = useState('Hyderabad, Telangana');
  const [destination, setDestination] = useState('');
  const [selectedCoordinates, setSelectedCoordinates] = useState<Coordinates | undefined>(undefined);
  const [days, setDays] = useState(4);
  const [startDate, setStartDate] = useState('');
  const [travelStyle, setTravelStyle] = useState('Cultural & Heritage');
  const [pace, setPace] = useState('Balanced');

  const handleVoiceParse = (text: string) => {
    const lower = text.toLowerCase();
    const matchedCity = CITIES_DATABASE.find(c => 
      lower.includes(c.name.toLowerCase())
    );
    if (matchedCity) {
      setDestination(`${matchedCity.name}, ${matchedCity.stateOrCountry}`);
      setSelectedCoordinates(matchedCity.coordinates);
    } else {
      setDestination(text.split(/[,.]/)[0].trim());
    }

    const dayMatch = text.match(/(\d+)\s*(?:day|days)/i);
    if (dayMatch) {
      const parsedDays = parseInt(dayMatch[1], 10);
      if (parsedDays >= 1 && parsedDays <= 14) {
        setDays(parsedDays);
      }
    }

    if (lower.includes('food') || lower.includes('culinary')) setTravelStyle('Foodie & Culinary');
    else if (lower.includes('trek') || lower.includes('adventure') || lower.includes('nature')) setTravelStyle('Nature & Adventure');
    else if (lower.includes('relax') || lower.includes('luxury') || lower.includes('resort')) setTravelStyle('Relaxation & Luxury');
    else if (lower.includes('party') || lower.includes('nightlife')) setTravelStyle('Urban & Nightlife');
    else if (lower.includes('family') || lower.includes('kids')) setTravelStyle('Family Fun');
    else if (lower.includes('culture') || lower.includes('heritage') || lower.includes('temple')) setTravelStyle('Cultural & Heritage');

    if (lower.includes('luxury') || lower.includes('royal')) setBudgetLevel('Luxury');
    else if (lower.includes('budget') || lower.includes('cheap') || lower.includes('backpack')) setBudgetLevel('Budget');
    else if (lower.includes('moderate') || lower.includes('comfort')) setBudgetLevel('Moderate');

    setInterests(text);
  };
  const [partySize, setPartySize] = useState('Couple');
  const [budgetLevel, setBudgetLevel] = useState('Moderate');
  const [currency, setCurrency] = useState('INR');
  const [interests, setInterests] = useState('');
  const [dietary, setDietary] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Sync initial city if passed from City Explorer
  useEffect(() => {
    if (initialCity) {
      setDestination(`${initialCity.name}, ${initialCity.stateOrCountry}`);
      setSelectedCoordinates(initialCity.coordinates);
      setDays(initialCity.suggestedDays || 3);
    }
  }, [initialCity]);

  if (!isOpen) return null;

  const steps = [
    'Exploring local weather, optimal travel season, and road connectivity...',
    'Curating iconic heritage sights, temples, markets, and scenic spots...',
    'Formulating balanced morning, afternoon, and evening timelines with live map coordinates...',
    'Calculating accurate prices in Indian Rupees (₹) and personalized packing checklist...'
  ];

  // Filter city suggestions based on text, prioritizing direct city name prefix matches
  const trimmedQuery = destination.trim().toLowerCase();
  const citySuggestions = trimmedQuery
    ? CITIES_DATABASE.filter(c =>
        c.name.toLowerCase().includes(trimmedQuery) ||
        c.stateOrCountry.toLowerCase().includes(trimmedQuery)
      )
        .sort((a, b) => {
          const aStarts = a.name.toLowerCase().startsWith(trimmedQuery) ? 0 : 1;
          const bStarts = b.name.toLowerCase().startsWith(trimmedQuery) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
          const aNameHit = a.name.toLowerCase().includes(trimmedQuery) ? 0 : 1;
          const bNameHit = b.name.toLowerCase().includes(trimmedQuery) ? 0 : 1;
          return aNameHit - bNameHit;
        })
        .slice(0, 8)
    : [];

  const handleSelectSuggestedCity = (city: CityPreset) => {
    setDestination(`${city.name}, ${city.stateOrCountry}`);
    setSelectedCoordinates(city.coordinates);
    setDays(city.suggestedDays || 3);
    setShowSuggestions(false);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) {
      setErrorMsg('Please specify a destination city.');
      return;
    }

    setErrorMsg('');
    setIsGenerating(true);
    setGenerationStep(0);

    const stepInterval = setInterval(() => {
      setGenerationStep(prev => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 800);

    try {
      const trimmedDest = destination.trim();
      const lowerDest = trimmedDest.toLowerCase();
      const matchedDbCity = CITIES_DATABASE.find(
        (c) =>
          lowerDest.includes(c.name.toLowerCase()) ||
          c.name.toLowerCase().includes(lowerDest.split(',')[0].trim())
      );
      const resolvedRequestCoords = isValidCoordinate(selectedCoordinates)
        ? selectedCoordinates
        : matchedDbCity?.coordinates || null;

      const response = await fetch(apiUrl('/api/generate-plan'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originCity: originCity.trim() || 'Hyderabad, Telangana',
          destination: trimmedDest,
          destinationCoordinates: resolvedRequestCoords,
          days,
          travelStyle,
          pace,
          partySize,
          budget: budgetLevel,
          currency: 'INR',
          interests,
          dietary
        })
      });

      if (!response.ok) {
        throw new Error('Server returned an error generating your travel plan.');
      }

      const data = await response.json();
      const plan = data.plan;

      // Transform packing list into interactive category arrays
      const packingCategories = [
        {
          name: 'Clothing & Footwear',
          items: (plan.packingList?.clothing || []).map((item: string, i: number) => ({
            id: `pack-c-${i}`,
            text: item,
            packed: false
          }))
        },
        {
          name: 'Electronics & Gadgets',
          items: (plan.packingList?.tech || []).map((item: string, i: number) => ({
            id: `pack-t-${i}`,
            text: item,
            packed: false
          }))
        },
        {
          name: 'Money & Travel Documents',
          items: (plan.packingList?.documents || []).map((item: string, i: number) => ({
            id: `pack-d-${i}`,
            text: item,
            packed: false
          }))
        },
        {
          name: 'Health & Essentials',
          items: [
            ...(plan.packingList?.toiletries || []),
            ...(plan.packingList?.essentials || [])
          ].map((item: string, i: number) => ({
            id: `pack-e-${i}`,
            text: item,
            packed: false
          }))
        }
      ];

      const centerCoord: Coordinates = isValidCoordinate(plan.centerCoordinates)
        ? plan.centerCoordinates
        : resolvedRequestCoords || { lat: 20.5937, lng: 78.9629 };
      const partyCount = getPartyCount(partySize);
      const finalDestination = plan.destination || trimmedDest;
      const computedTransit = calculateIntercityTransit(
        originCity.trim() || 'Hyderabad, Telangana, India',
        finalDestination,
        partyCount,
        centerCoord
      );

      const fullTrip: TripPlan = {
        id: `trip-${Date.now()}`,
        title: `${plan.days?.length || days}-Day Journey in ${finalDestination}`,
        originCity: originCity.trim() || 'Hyderabad, Telangana, India',
        destination: finalDestination,
        centerCoordinates: centerCoord,
        intercityTransit: computedTransit,
        weatherForecast: generateFallbackWeather(finalDestination, centerCoord),
        famousMustVisitPlaces: getFamousPlacesForCity(finalDestination),
        startDate: startDate || new Date().toISOString().split('T')[0],
        daysCount: plan.days?.length || days,
        travelStyle,
        pace,
        partySize,
        budgetLevel,
        currency: 'INR',
        currencySymbol: '₹',
        interests,
        dietary,
        destinationSummary: plan.destinationSummary || `A memorable trip planned to ${finalDestination}`,
        tagline: plan.tagline || `Discover the magical soul of ${finalDestination}`,
        bestTimeToVisit: plan.bestTimeToVisit || 'October to March',
        weatherOverview: plan.weatherOverview || 'Pleasant and sunny conditions',
        currencyTips: plan.currencyTips || 'Indian Rupee (₹). UPI works everywhere.',
        budgetBreakdown: plan.budgetBreakdown || {
          currency: 'INR',
          symbol: '₹',
          accommodation: days * 3500,
          foodAndDining: days * 1500,
          activitiesAndPasses: days * 800,
          transportation: days * 700,
          bufferAndGifts: days * 900,
          estimatedTotal: days * 7400
        },
        days: (plan.days || []).map((d: any, idx: number) => ({
          dayNumber: d.dayNumber || idx + 1,
          theme: d.theme || `Day ${idx + 1} Sights`,
          estimatedDayCostINR: d.estimatedDayCostINR || 0,
          activities: (d.activities || []).map((act: any, aIdx: number) => {
            const parsedPrice = parsePriceINR(act.estimatedCost, act.estimatedPriceINR);
            return {
              id: act.id || `act-${idx + 1}-${aIdx + 1}`,
              timeSlot: act.timeSlot || 'Daytime',
              title: act.title || 'Sightseeing Attraction',
              description: act.description || 'Explore scenic architecture and local surroundings.',
              location: act.location || finalDestination,
              category: act.category || 'Sightseeing',
              estimatedCost:
                act.estimatedCost ||
                (parsedPrice === 0 ? 'Free Entry' : `₹${parsedPrice.toLocaleString('en-IN')}`),
              estimatedPriceINR: parsedPrice,
              coordinates: isValidCoordinate(act.coordinates)
                ? act.coordinates
                : {
                    lat: Number((centerCoord.lat + ((aIdx * 0.012) % 0.04) - 0.015).toFixed(5)),
                    lng: Number((centerCoord.lng + ((aIdx * 0.015) % 0.04) - 0.015).toFixed(5))
                  },
              proTip: act.proTip || 'Arrive early to avoid lines.',
              completed: false
            };
          })
        })),
        packingCategories,
        localTips: plan.localTips || {
          etiquette: ['Remove footwear before entering shrines', 'UPI payments accepted everywhere'],
          mustTryFoods: ['Authentic regional thali', 'Local street chai & snacks'],
          safetyTips: ['Keep emergency numbers handy', 'Drink bottled RO water'],
          usefulPhrases: [{ phrase: 'Namaste', translation: 'Traditional greeting' }]
        },
        expenses: [],
        createdAt: Date.now()
      };

      const syncedTrip = syncTripPricing(fullTrip);
      clearInterval(stepInterval);
      onTripGenerated(syncedTrip);
      onClose();
    } catch (err: any) {
      clearInterval(stepInterval);
      console.error('Trip generation error:', err);
      setErrorMsg(err.message || 'Something went wrong. Please check your connection and try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 my-6">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-sky-600 via-sky-700 to-indigo-700 p-6 text-white relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-sky-200 text-xs font-semibold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" /> AI Itinerary Architect • Indian Rupees (₹)
          </div>
          <h2 className="text-2xl font-bold">Plan Your Dream Trip</h2>
          <p className="text-sky-100 text-xs sm:text-sm mt-1">
            Gemini AI will craft a personalized day-by-day itinerary with exact map coordinates, realistic prices in Indian Rupees (₹), and a custom packing list.
          </p>
        </div>

        {isGenerating ? (
          <div className="p-10 flex flex-col items-center justify-center text-center space-y-6">
            <div className="relative">
              <div className="w-20 h-20 rounded-full border-4 border-sky-100 border-t-sky-600 animate-spin flex items-center justify-center"></div>
              <Sparkles className="w-8 h-8 text-sky-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">Generating Your AI Smart Itinerary</h3>
              <p className="text-sky-700 text-sm font-medium mt-1 animate-fade-in">
                {steps[generationStep]}
              </p>
              <div className="flex items-center justify-center gap-2 mt-3 text-xs font-semibold text-slate-600 bg-slate-100 py-1 px-3 rounded-full inline-flex">
                <span>{destination}</span>
                <span>•</span>
                <span>{days} Days</span>
                <span>•</span>
                <span>INR (₹)</span>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGenerate} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm text-rose-700 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                {errorMsg}
              </div>
            )}

            {/* Voice Plan Assistant Banner */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-indigo-50 to-purple-50 border border-sky-200/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white shadow-xs shrink-0">
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <span>Voice Travel Dictation</span>
                    <span className="text-3xs font-bold px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-300">
                      gemini-3.5-transcribe
                    </span>
                  </div>
                  <div className="text-2xs text-slate-500">
                    Dictate your destination, days & budget to auto-fill this form!
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <VoiceMicButton
                  label="Dictate Entire Trip"
                  prompt="Transcribe this spoken travel plan with destination, days, travel style, and budget preferences accurately."
                  onTranscribeComplete={handleVoiceParse}
                />
                {onOpenLiveVoice && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLiveVoice();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                    title="Real-time two-way voice with gemini-3.8-live"
                  >
                    <Radio className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                    <span>Talk Live</span>
                  </button>
                )}
              </div>
            </div>

            {/* Starting Point (Your City) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-emerald-600" />
                  Starting Point (Your City) <span className="text-rose-500">*</span>
                </label>
                <span className="text-2xs text-slate-400 font-medium">For Flight, Train, Bus & Fuel Prices</span>
              </div>
              <input
                type="text"
                required
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                placeholder="e.g. Hyderabad, Delhi NCR, Mumbai, Bengaluru, Chennai..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium text-slate-800 shadow-2xs"
              />
              {/* Quick Origin City Chips */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap" data-testid="origin-quick-chips">
                <span className="text-2xs text-slate-400 font-semibold uppercase tracking-wider">Quick Select:</span>
                {['Hyderabad', 'Delhi NCR', 'Mumbai', 'Bengaluru', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad'].map(orig => (
                  <button
                    key={orig}
                    type="button"
                    data-testid={`origin-chip-${orig.split(' ')[0].toLowerCase()}`}
                    onClick={() => setOriginCity(orig)}
                    className="text-2xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 transition cursor-pointer font-medium"
                  >
                    {orig.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Destination Input with City Directory Button */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-sky-600" />
                  Final Destination City <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-3">
                  {onOpenCityExplorer && (
                    <button
                      type="button"
                      onClick={onOpenCityExplorer}
                      className="text-xs font-bold text-sky-600 hover:text-sky-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Browse All Cities ({CITIES_DATABASE.length})</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <input
                  type="text"
                  required
                  value={destination}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    setSelectedCoordinates(undefined);
                    setShowSuggestions(true);
                  }}
                  placeholder="e.g. Hyderabad, Jaipur, Munnar, Goa, Delhi, Manali, Dubai..."
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-medium text-slate-800 shadow-2xs"
                />
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  <VoiceMicButton
                    iconOnly
                    prompt="Transcribe this destination city name in India or worldwide accurately."
                    title="Speak destination city (transcribed by gemini-3.5-transcribe)"
                    onTranscribeComplete={(cityText) => {
                      setDestination(cityText.replace(/[.]+$/, ''));
                      setShowSuggestions(true);
                    }}
                  />
                </div>
              </div>

              {/* Autocomplete Dropdown */}
              {showSuggestions && citySuggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 overflow-hidden divide-y divide-slate-100">
                  {citySuggestions.map(c => (
                    <div
                      key={c.name}
                      onClick={() => handleSelectSuggestedCity(c)}
                      className="p-2.5 hover:bg-sky-50 flex items-center justify-between cursor-pointer transition text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">{c.name}</span>
                        <span className="text-slate-500 text-2xs ml-1.5">{c.stateOrCountry}</span>
                        <p className="text-2xs text-slate-400 mt-0.5">{c.popularFor}</p>
                      </div>
                      <span className="text-2xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        ₹{c.avgDailyBudgetINR.toLocaleString()}/d
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Indian Destination Pills */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap" data-testid="destination-quick-chips">
                <span className="text-2xs text-slate-400 font-semibold uppercase tracking-wider">Top Indian Cities:</span>
                {POPULAR_INDIAN_DESTINATIONS.map((pop) => (
                  <button
                    key={pop}
                    type="button"
                    data-testid={`dest-chip-${pop.split(',')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onClick={() => {
                      setDestination(pop);
                      setShowSuggestions(false);
                    }}
                    className="text-2xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-sky-50 hover:text-sky-700 text-slate-600 transition cursor-pointer font-medium"
                  >
                    {pop.split(',')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Days & Start Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Duration</span>
                  <span className="text-sky-600 font-bold">{days} Days</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-slate-500 px-2 py-1 rounded-md bg-slate-100 min-w-10 text-center">
                    {days}d
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  Estimated Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-700 shadow-2xs"
                />
              </div>
            </div>

            {/* Travel Style */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Travel Style & Vibe
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TRAVEL_STYLES.map((style) => {
                  const Icon = style.icon;
                  const isSelected = travelStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setTravelStyle(style.id)}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-xs font-medium transition cursor-pointer ${
                        isSelected
                          ? 'border-sky-600 bg-sky-50 text-sky-900 shadow-2xs font-semibold'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-sky-600' : 'text-slate-400'}`} />
                      <span className="truncate">{style.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Party Size & Pace */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-500" />
                  Party Size
                </label>
                <select
                  data-testid="party-size-select"
                  aria-label="Party Size"
                  value={partySize}
                  onChange={(e) => setPartySize(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-700 bg-white shadow-2xs"
                >
                  {PARTY_SIZES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Itinerary Pace
                </label>
                <div className="grid grid-cols-3 gap-1.5" data-testid="trip-pace-group">
                  {['Relaxed', 'Balanced', 'Action-Packed'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      data-testid={`pace-btn-${p.toLowerCase()}`}
                      onClick={() => setPace(p)}
                      className={`py-2 px-1 text-center rounded-xl text-xs font-medium transition cursor-pointer ${
                        pace === p
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Budget & Currency (INR Default) */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="font-bold text-emerald-600 text-sm">₹</span>
                    Budget Level in Indian Rupees (INR)
                  </span>
                  <span className="text-2xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Currency: INR (₹)
                  </span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {BUDGET_LEVELS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBudgetLevel(b.id)}
                      className={`p-2.5 rounded-xl border text-left text-xs transition cursor-pointer ${
                        budgetLevel === b.id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600'
                      }`}
                    >
                      <div className="font-bold text-slate-900">{b.label}</div>
                      <div className="text-2xs text-slate-500 mt-0.5">{b.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Special Interests */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Special Interests & Activities (Optional)
                </label>
                <span className="text-3xs text-slate-400">Speak or type requests</span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  placeholder="e.g. Photography, street food, temples, shopping, scenic trekking, boat rides"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-700 shadow-2xs"
                />
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  <VoiceMicButton
                    iconOnly
                    prompt="Transcribe these travel preferences, interests, and dietary choices accurately."
                    title="Speak interests (transcribed by gemini-3.5-transcribe)"
                    onTranscribeComplete={(speechText) => {
                      setInterests((prev) => (prev ? `${prev}, ${speechText}` : speechText));
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 via-sky-700 to-indigo-700 hover:from-sky-700 hover:to-indigo-800 text-white font-semibold text-sm shadow-md shadow-sky-600/30 flex items-center justify-center gap-2 transition transform active:scale-98 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-sky-200" />
                Generate AI Smart Itinerary in Indian Rupees (₹)
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
