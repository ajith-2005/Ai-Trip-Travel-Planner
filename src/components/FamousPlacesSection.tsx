import React, { useEffect, useState } from 'react';
import { TripPlan, FamousPlace, Activity } from '../types';
import { getFamousPlacesForCity } from '../data/famousPlaces';
import { parsePriceINR, syncTripPricing } from '../utils/pricing';
import { 
  Landmark, 
  CheckCircle2, 
  Circle, 
  Clock, 
  MapPin, 
  Sparkles, 
  Plus, 
  ExternalLink, 
  Calendar, 
  ShieldCheck, 
  Tag, 
  X,
  Compass
} from 'lucide-react';

interface FamousPlacesSectionProps {
  trip: TripPlan;
  onUpdateTrip: (updated: TripPlan) => void;
}

export const FamousPlacesSection: React.FC<FamousPlacesSectionProps> = ({ trip, onUpdateTrip }) => {
  const famousPlaces: FamousPlace[] = trip.famousMustVisitPlaces && trip.famousMustVisitPlaces.length > 0
    ? trip.famousMustVisitPlaces
    : getFamousPlacesForCity(trip.destination);

  const [filterMode, setFilterMode] = useState<'all' | 'confirmed'>('all');
  const [addingPlaceToDay, setAddingPlaceToDay] = useState<FamousPlace | null>(null);
  const [selectedDayToAdd, setSelectedDayToAdd] = useState<number>(1);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('Morning (09:00 - 12:00)');
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);

  // Custom Place Form
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Iconic Landmark');
  const [customTagline, setCustomTagline] = useState('');
  const [customPrice, setCustomPrice] = useState('₹150');
  const [customHighlight, setCustomHighlight] = useState('');
  const [customLocation, setCustomLocation] = useState('');

  const toggleConfirmPlace = (placeId: string) => {
    const updated = famousPlaces.map(p => 
      p.id === placeId ? { ...p, confirmedVisit: !p.confirmedVisit } : p
    );
    onUpdateTrip({ ...trip, famousMustVisitPlaces: updated });
  };

  const handleConfirmAll = () => {
    const updated = famousPlaces.map(p => ({ ...p, confirmedVisit: true }));
    onUpdateTrip({ ...trip, famousMustVisitPlaces: updated });
  };

  useEffect(() => {
    if (selectedDayToAdd > trip.days.length) {
      setSelectedDayToAdd(1);
    }
  }, [trip.id, trip.days.length, selectedDayToAdd]);

  const handleAddPlaceToItinerary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingPlaceToDay) return;

    const priceNum = parsePriceINR(addingPlaceToDay.estimatedCostINR);

    const newActivity: Activity = {
      id: `act-fp-${Date.now()}`,
      timeSlot: selectedTimeSlot,
      title: addingPlaceToDay.name,
      description: addingPlaceToDay.description,
      location: addingPlaceToDay.location || trip.destination,
      category: 'Sightseeing',
      estimatedCost: addingPlaceToDay.estimatedCostINR,
      estimatedPriceINR: priceNum,
      coordinates: addingPlaceToDay.coordinates || trip.centerCoordinates,
      proTip: addingPlaceToDay.mustDoHighlight,
      completed: false
    };

    const updatedDays = trip.days.map(d => {
      if (d.dayNumber === selectedDayToAdd) {
        return {
          ...d,
          activities: [...d.activities, newActivity]
        };
      }
      return d;
    });

    onUpdateTrip(syncTripPricing({ ...trip, days: updatedDays }));
    setAddingPlaceToDay(null);
  };

  const handleAddCustomPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const newPlace: FamousPlace = {
      id: `fp-custom-${Date.now()}`,
      name: customName.trim(),
      category: customCategory,
      tagline: customTagline.trim() || `Iconic unmissable destination in ${trip.destination}`,
      description: `Must-visit famous spot recommended for travelers exploring ${trip.destination}.`,
      estimatedCostINR: customPrice.startsWith('₹') ? customPrice : `₹${customPrice}`,
      suggestedDuration: '2 Hours',
      bestTimeToVisit: '09:00 AM - 12:00 PM',
      mustDoHighlight: customHighlight.trim() || 'Enjoy the architecture and take memorable photos',
      location: customLocation.trim() || trip.destination,
      confirmedVisit: true
    };

    const updated = [newPlace, ...famousPlaces];
    onUpdateTrip({ ...trip, famousMustVisitPlaces: updated });

    setIsAddCustomOpen(false);
    setCustomName('');
    setCustomTagline('');
    setCustomHighlight('');
    setCustomLocation('');
  };

  const confirmedCount = famousPlaces.filter(p => p.confirmedVisit).length;
  const displayedPlaces = filterMode === 'confirmed' 
    ? famousPlaces.filter(p => p.confirmedVisit)
    : famousPlaces;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-800">
                Famous Places You Have To Visit (Confirmed List)
              </h3>
              <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                {confirmedCount} of {famousPlaces.length} Confirmed
              </span>
            </div>
            <p className="text-xs text-slate-500">
              The essential iconic landmarks, UNESCO monuments, and cultural wonders for {trip.destination}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Filter toggle */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                filterMode === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({famousPlaces.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('confirmed')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                filterMode === 'confirmed' ? 'bg-white text-emerald-800 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Confirmed ({confirmedCount})
            </button>
          </div>

          <button
            type="button"
            onClick={handleConfirmAll}
            className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition cursor-pointer flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Confirm All</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddCustomOpen(true)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Spot</span>
          </button>
        </div>
      </div>

      {/* Famous Places Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {displayedPlaces.map((place) => {
          const isAlreadyScheduled = trip.days.some(d => 
            d.activities.some(a => a.title.toLowerCase().includes(place.name.toLowerCase()) || place.name.toLowerCase().includes(a.title.toLowerCase()))
          );
          const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.location || trip.destination}`)}`;

          return (
            <div
              key={place.id}
              className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between relative ${
                place.confirmedVisit
                  ? 'bg-gradient-to-br from-emerald-50/20 via-white to-slate-50/50 border-emerald-200 shadow-xs'
                  : 'bg-white border-slate-200 opacity-75'
              }`}
            >
              <div className="space-y-2.5">
                {/* Category & Status Bar */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-2xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                    {place.category}
                  </span>

                  {/* Confirmation Toggle Button */}
                  <button
                    type="button"
                    onClick={() => toggleConfirmPlace(place.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-2xs font-bold transition cursor-pointer ${
                      place.confirmedVisit
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {place.confirmedVisit ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Visit Confirmed</span>
                      </>
                    ) : (
                      <>
                        <Circle className="w-3 h-3" />
                        <span>Confirm Visit</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Title & Tagline */}
                <div>
                  <h4 className="text-base font-bold text-slate-900">{place.name}</h4>
                  <p className="text-xs text-sky-800 font-medium mt-0.5 leading-snug">
                    {place.tagline}
                  </p>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {place.description}
                </p>

                {/* Must-Do Highlight */}
                {place.mustDoHighlight && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-semibold text-amber-900">Must-Do Experience: </strong>
                      <span>{place.mustDoHighlight}</span>
                    </div>
                  </div>
                )}

                {/* Meta details: Timing & Cost */}
                <div className="grid grid-cols-2 gap-2 text-2xs pt-1">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{place.bestTimeToVisit}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-bold justify-end">
                    <span>{place.estimatedCostINR}</span>
                  </div>
                </div>
              </div>

              {/* Bottom Card Actions */}
              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-2xs font-semibold text-sky-600 hover:text-sky-800 hover:underline"
                >
                  <MapPin className="w-3 h-3" />
                  <span>View on Maps</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>

                <div className="flex items-center gap-2">
                  {isAlreadyScheduled ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-2xs font-semibold">
                      <Calendar className="w-3 h-3" />
                      <span>In Day Schedule</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingPlaceToDay(place)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-2xs font-bold transition cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add to Day Schedule</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Spot to Day Modal */}
      {addingPlaceToDay && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div>
                <h4 className="font-bold text-sm text-slate-800">Add to Itinerary</h4>
                <p className="text-2xs text-slate-500">{addingPlaceToDay.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setAddingPlaceToDay(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPlaceToItinerary} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Choose Day to Schedule
                </label>
                <select
                  value={selectedDayToAdd}
                  onChange={(e) => setSelectedDayToAdd(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  {trip.days.map(d => (
                    <option key={d.dayNumber} value={d.dayNumber}>
                      Day {d.dayNumber}: {d.theme}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Time Slot
                </label>
                <select
                  value={selectedTimeSlot}
                  onChange={(e) => setSelectedTimeSlot(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Morning (08:30 - 11:30)">Morning (08:30 - 11:30)</option>
                  <option value="Afternoon (12:00 - 15:30)">Afternoon (12:00 - 15:30)</option>
                  <option value="Evening (16:30 - 19:30)">Evening (16:30 - 19:30)</option>
                  <option value="Night (20:00 - 22:30)">Night (20:00 - 22:30)</option>
                </select>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 text-2xs text-slate-600 border border-slate-200">
                <span className="font-semibold block text-slate-800">Cost: {addingPlaceToDay.estimatedCostINR}</span>
                <span>Includes confirmed highlight pro tip and map coordinates.</span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddingPlaceToDay(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Confirm & Add to Day {selectedDayToAdd}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Custom Spot Modal */}
      {isAddCustomOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h4 className="font-bold text-sm text-slate-800">Add Must-Visit Famous Place</h4>
              <button
                type="button"
                onClick={() => setIsAddCustomOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomPlace} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Place Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Nahargarh Biological Park"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="e.g. Fort, Temple, Lake"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cost in ₹</label>
                  <input
                    type="text"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    placeholder="e.g. ₹100 or Free"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catchy Tagline</label>
                <input
                  type="text"
                  value={customTagline}
                  onChange={(e) => setCustomTagline(e.target.value)}
                  placeholder="Why is it famous?"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Must-Do Highlight</label>
                <input
                  type="text"
                  value={customHighlight}
                  onChange={(e) => setCustomHighlight(e.target.value)}
                  placeholder="e.g. Don't miss the lion safari"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Location / Address</label>
                <input
                  type="text"
                  value={customLocation}
                  onChange={(e) => setCustomLocation(e.target.value)}
                  placeholder="e.g. Jaipur-Delhi Highway"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCustomOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Save to Confirmed List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
