import React, { useEffect, useState } from 'react';
import { TripPlan, TransitOption, TrainClassCost } from '../types';
import { calculateIntercityTransit } from '../utils/transitCalculator';
import { getPartyCount, syncTripPricing } from '../utils/pricing';
import { 
  Plane, 
  Train, 
  Bus, 
  Car, 
  Bike, 
  Navigation, 
  Clock, 
  Fuel, 
  Receipt, 
  Check, 
  ArrowRight, 
  Info, 
  Edit3, 
  CheckCircle2, 
  Sparkles,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';

interface TransitBreakdownViewProps {
  trip: TripPlan;
  onUpdateTrip: (updated: TripPlan) => void;
}

export const TransitBreakdownView: React.FC<TransitBreakdownViewProps> = ({ trip, onUpdateTrip }) => {
  const [activeMode, setActiveMode] = useState<'flight' | 'train' | 'bus' | 'car' | 'bike'>(
    trip.intercityTransit?.selectedMode || 'train'
  );
  const [isEditingOrigin, setIsEditingOrigin] = useState(false);
  const [originInput, setOriginInput] = useState(trip.originCity || 'Delhi NCR, India');

  useEffect(() => {
    setOriginInput(trip.originCity || 'Hyderabad, Telangana, India');
    setActiveMode(trip.intercityTransit?.selectedMode || 'train');
    setIsEditingOrigin(false);
  }, [trip.id, trip.originCity, trip.intercityTransit?.selectedMode]);

  const partyCount = getPartyCount(trip.partySize);

  // Compute or read existing transit details
  const transitData = trip.intercityTransit || calculateIntercityTransit(
    trip.originCity || 'Hyderabad, Telangana, India',
    trip.destination,
    partyCount,
    trip.centerCoordinates
  );

  const handleSaveOrigin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!originInput.trim()) return;

    const newTransit = calculateIntercityTransit(
      originInput.trim(),
      trip.destination,
      partyCount,
      trip.centerCoordinates
    );

    onUpdateTrip({
      ...trip,
      originCity: originInput.trim(),
      intercityTransit: newTransit
    });
    setIsEditingOrigin(false);
  };

  const handleSelectModeForBudget = (mode: 'flight' | 'train' | 'bus' | 'car' | 'bike') => {
    setActiveMode(mode);
    const selectedOption = transitData.options[mode];
    
    // Calculate new total transport cost
    let newTransportCost = selectedOption.estimatedCostINR;
    if (mode === 'flight' || mode === 'train' || mode === 'bus') {
      newTransportCost = selectedOption.estimatedCostINR * partyCount;
    }

    const updatedTransit = {
      ...transitData,
      selectedMode: mode
    };

    onUpdateTrip(syncTripPricing({
      ...trip,
      intercityTransit: updatedTransit,
      budgetBreakdown: {
        ...trip.budgetBreakdown,
        transportation: newTransportCost,
        intercityTransitEstimated: newTransportCost,
      }
    }));
  };

  const currentOption = transitData.options[activeMode];

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case 'flight': return Plane;
      case 'train': return Train;
      case 'bus': return Bus;
      case 'car': return Car;
      case 'bike': return Bike;
      default: return Navigation;
    }
  };

  return (
    <div className="space-y-6">
      {/* Route Journey Banner: Origin to Final Destination */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 text-white rounded-2xl p-6 sm:p-7 shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/30 flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-sky-400" />
              Inter-City Journey Route & Cost Calculator
            </span>

            <div className="text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-1 rounded-full">
              Approx Distance: ~{transitData.distanceKm} km
            </div>
          </div>

          {/* Visual Route Connector */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Origin City */}
            <div className="text-center md:text-left flex-1">
              <span className="text-2xs uppercase tracking-wider text-sky-300 font-bold block mb-0.5">
                Starting Point (Your City)
              </span>
              {isEditingOrigin ? (
                <form onSubmit={handleSaveOrigin} className="flex items-center gap-2 mt-1">
                  <input
                    type="text"
                    value={originInput}
                    onChange={(e) => setOriginInput(e.target.value)}
                    placeholder="e.g. Hyderabad, Mumbai, Delhi..."
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-white border border-sky-400 text-xs focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingOrigin(false)}
                    className="px-2 py-1.5 text-slate-400 hover:text-white text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2 justify-center md:justify-start">
                  <span className="text-lg sm:text-xl font-extrabold text-white">
                    {trip.originCity || 'Delhi NCR, India'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOriginInput(trip.originCity || 'Delhi NCR, India');
                      setIsEditingOrigin(true);
                    }}
                    className="p-1 text-sky-300 hover:text-white rounded transition cursor-pointer"
                    title="Change starting city"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Middle Highway Graphic */}
            <div className="flex items-center gap-2 text-sky-400 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold shrink-0">
              <span>✈️ 🚆 🚌 🚗 🏍️</span>
              <span className="text-slate-300 font-mono">~{transitData.distanceKm} km</span>
              <ArrowRight className="w-4 h-4 text-sky-300" />
            </div>

            {/* Destination City */}
            <div className="text-center md:text-right flex-1">
              <span className="text-2xs uppercase tracking-wider text-emerald-300 font-bold block mb-0.5">
                Final Destination
              </span>
              <span className="text-lg sm:text-xl font-extrabold text-white">
                {trip.destination}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Transit Mode Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { mode: 'flight', label: 'Flight', icon: Plane, cost: transitData.options.flight.priceRangeFormatted.split('per')[0] },
          { mode: 'train', label: 'Train (IRCTC)', icon: Train, cost: transitData.options.train.priceRangeFormatted.split('(')[0] },
          { mode: 'bus', label: 'AC Bus', icon: Bus, cost: transitData.options.bus.priceRangeFormatted.split('per')[0] },
          { mode: 'car', label: 'Own Car', icon: Car, cost: `₹${transitData.options.car.fuelCostINR?.toLocaleString('en-IN')} fuel` },
          { mode: 'bike', label: 'Bike', icon: Bike, cost: `₹${transitData.options.bike.fuelCostINR?.toLocaleString('en-IN')} petrol` }
        ].map((item) => {
          const Icon = item.icon;
          const isSelected = activeMode === item.mode;
          const isTripChosen = trip.intercityTransit?.selectedMode === item.mode;
          return (
            <button
              key={item.mode}
              type="button"
              onClick={() => setActiveMode(item.mode as any)}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'border-sky-600 bg-sky-50/80 shadow-md ring-2 ring-sky-500/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  isSelected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                {isTripChosen && (
                  <span className="text-2xs font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                    <Check className="w-2.5 h-2.5" /> Selected
                  </span>
                )}
              </div>

              <div>
                <div className="font-bold text-xs sm:text-sm text-slate-800">{item.label}</div>
                <div className="text-2xs font-semibold text-emerald-700 mt-0.5 truncate">{item.cost}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Mode Detailed Breakdown Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
              {React.createElement(getModeIcon(activeMode), { className: 'w-6 h-6' })}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-800">{currentOption.title}</h3>
                <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  {currentOption.duration}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Route from <span className="font-semibold text-slate-700">{trip.originCity || 'Your City'}</span> to <span className="font-semibold text-slate-700">{trip.destination}</span>
              </p>
            </div>
          </div>

          {/* Action to set as Trip's Transit Mode */}
          <button
            type="button"
            onClick={() => handleSelectModeForBudget(activeMode)}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-2 cursor-pointer ${
              trip.intercityTransit?.selectedMode === activeMode
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {trip.intercityTransit?.selectedMode === activeMode
                ? 'Active in Trip Budget'
                : 'Use this Mode for Trip Budget'}
            </span>
          </button>
        </div>

        {/* Cost & Price Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-2xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Estimated Price / Fare
            </span>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-800">
              {currentOption.priceRangeFormatted}
            </div>
            <p className="text-2xs text-slate-500 mt-1">
              {activeMode === 'car' || activeMode === 'bike' 
                ? 'Total fuel + toll expenses for the vehicle' 
                : `Per person ticket rate (x${partyCount} travelers: ~₹${(currentOption.estimatedCostINR * partyCount).toLocaleString('en-IN')})`}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-2xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Travel Duration & Distance
            </span>
            <div className="text-base sm:text-lg font-bold text-slate-800">
              {currentOption.duration}
            </div>
            <p className="text-2xs text-slate-500 mt-1">
              Approx {transitData.distanceKm} km inter-city distance
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-2xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Airlines / Operators / Highway
            </span>
            <div className="text-xs font-semibold text-slate-700 space-y-0.5">
              {currentOption.operatorsOrAirlines ? (
                currentOption.operatorsOrAirlines.join(', ')
              ) : currentOption.routeHighway ? (
                currentOption.routeHighway
              ) : (
                'National Highway Network'
              )}
            </div>
            <p className="text-2xs text-slate-500 mt-1">Reliable connectivity</p>
          </div>
        </div>

        {/* Specific Mode Special Cards (e.g. Train Classes or Car Fuel vs Toll breakdown) */}
        {activeMode === 'train' && currentOption.trainClasses && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Indian Railways (IRCTC) Fare by Coach Class:
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {currentOption.trainClasses.map(tc => (
                <div key={tc.className} className="p-3 rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="text-xs font-bold text-slate-700">{tc.className}</div>
                  <div className="text-base font-extrabold text-emerald-700 mt-1">
                    ₹{tc.priceINR.toLocaleString('en-IN')}
                  </div>
                  <div className="text-2xs text-slate-400">per seat / berth</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeMode === 'car' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
              <Fuel className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-amber-950 block">Petrol / Diesel Fuel Cost:</span>
                <span className="text-base font-extrabold text-amber-900">
                  ~₹{currentOption.fuelCostINR?.toLocaleString('en-IN')}
                </span>
                <p className="text-2xs text-amber-800 mt-0.5">
                  Calculated at ~14 km/L mileage @ ₹102/L fuel for {transitData.distanceKm} km
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 flex items-start gap-3">
              <Receipt className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-sky-950 block">FASTag Highway Toll Taxes:</span>
                <span className="text-base font-extrabold text-sky-900">
                  ~₹{currentOption.tollTaxINR?.toLocaleString('en-IN')}
                </span>
                <p className="text-2xs text-sky-800 mt-0.5">
                  Average ₹1.65/km on Indian Expressways and NH corridors
                </p>
              </div>
            </div>
          </div>
        )}

        {activeMode === 'bike' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-3">
              <Fuel className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-emerald-950 block">Total Petrol Expense:</span>
                <span className="text-base font-extrabold text-emerald-900">
                  ~₹{currentOption.fuelCostINR?.toLocaleString('en-IN')}
                </span>
                <p className="text-2xs text-emerald-800 mt-0.5">
                  Calculated at ~38 km/L mileage @ ₹102/L petrol for {transitData.distanceKm} km
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-indigo-950 block">Toll Tax Exemption:</span>
                <span className="text-base font-extrabold text-indigo-900">
                  ₹0 (Toll-Free for Two-Wheelers!)
                </span>
                <p className="text-2xs text-indigo-800 mt-0.5">
                  Bikes enjoy 100% toll exemption on Indian National Highways
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Highlights & Booking Advice */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Key Features & Benefits:
            </h4>
            <ul className="space-y-1.5">
              {currentOption.highlights.map((h, i) => (
                <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 text-xs text-amber-950 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-900">
              <Sparkles className="w-4 h-4 text-amber-600" />
              Smart Booking & Travel Tip:
            </div>
            <p className="leading-relaxed">{currentOption.bookingTip}</p>
          </div>
        </div>
      </div>

      {/* Side-by-Side Mode Comparison Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs overflow-hidden">
        <h3 className="font-bold text-sm text-slate-800 mb-3 flex items-center gap-2">
          <span>Side-by-Side Mode Comparison ({trip.originCity || 'Origin'} ➔ {trip.destination})</span>
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="p-3">Mode</th>
                <th className="p-3">Travel Time</th>
                <th className="p-3">Cost per Person</th>
                <th className="p-3">Total for Group ({partyCount})</th>
                <th className="p-3">Best Suited For</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { 
                  key: 'flight', 
                  name: 'Flight (Air)', 
                  time: transitData.options.flight.duration, 
                  perPerson: `~₹${transitData.options.flight.estimatedCostINR.toLocaleString('en-IN')}`,
                  total: `~₹${(transitData.options.flight.estimatedCostINR * partyCount).toLocaleString('en-IN')}`,
                  bestFor: 'Maximum speed & saving time'
                },
                { 
                  key: 'train', 
                  name: 'Train (IRCTC)', 
                  time: transitData.options.train.duration, 
                  perPerson: `~₹${transitData.options.train.estimatedCostINR.toLocaleString('en-IN')} (3A)`,
                  total: `~₹${(transitData.options.train.estimatedCostINR * partyCount).toLocaleString('en-IN')}`,
                  bestFor: 'Comfortable overnight journey & scenery'
                },
                { 
                  key: 'bus', 
                  name: 'AC Bus', 
                  time: transitData.options.bus.duration, 
                  perPerson: `~₹${transitData.options.bus.estimatedCostINR.toLocaleString('en-IN')}`,
                  total: `~₹${(transitData.options.bus.estimatedCostINR * partyCount).toLocaleString('en-IN')}`,
                  bestFor: 'Budget overnight travel & flexible spots'
                },
                { 
                  key: 'car', 
                  name: 'Own Car', 
                  time: transitData.options.car.duration, 
                  perPerson: `~₹${Math.round(transitData.options.car.estimatedCostINR / partyCount).toLocaleString('en-IN')}`,
                  total: `~₹${transitData.options.car.estimatedCostINR.toLocaleString('en-IN')} (Fuel + Toll)`,
                  bestFor: 'Family roadtrips & stopping anytime'
                },
                { 
                  key: 'bike', 
                  name: 'Motorbike', 
                  time: transitData.options.bike.duration, 
                  perPerson: `~₹${transitData.options.bike.estimatedCostINR.toLocaleString('en-IN')}`,
                  total: `~₹${transitData.options.bike.estimatedCostINR.toLocaleString('en-IN')} (Petrol)`,
                  bestFor: 'Solo & duo adventure riders'
                }
              ].map(row => (
                <tr 
                  key={row.key}
                  className={`hover:bg-slate-50 transition ${
                    activeMode === row.key ? 'bg-sky-50/50 font-medium' : ''
                  }`}
                >
                  <td className="p-3 font-bold text-slate-800">{row.name}</td>
                  <td className="p-3 text-slate-600">{row.time}</td>
                  <td className="p-3 font-bold text-emerald-700">{row.perPerson}</td>
                  <td className="p-3 font-extrabold text-slate-900">{row.total}</td>
                  <td className="p-3 text-slate-500">{row.bestFor}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSelectModeForBudget(row.key as any)}
                      className={`px-3 py-1 rounded-lg text-2xs font-bold transition cursor-pointer ${
                        trip.intercityTransit?.selectedMode === row.key
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 hover:bg-sky-600 hover:text-white text-slate-700'
                      }`}
                    >
                      {trip.intercityTransit?.selectedMode === row.key ? 'Active' : 'Choose'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
