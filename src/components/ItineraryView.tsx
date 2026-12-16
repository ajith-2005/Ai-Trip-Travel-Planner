import React, { useEffect, useState } from 'react';
import {
  TripPlan,
  DayPlan,
  Activity,
  ActivityCategory
} from '../types';
import { apiUrl } from '../utils/auth';
import { 
  Calendar, 
  MapPin, 
  ExternalLink, 
  CheckCircle2, 
  Circle, 
  RefreshCw, 
  Plus, 
  Lightbulb, 
  Clock, 
  Sun,
  ShieldCheck,
  Compass,
  X,
  Map as MapIcon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { InteractiveMap } from './InteractiveMap';
import { WeatherWidget } from './WeatherWidget';
import { FamousPlacesSection } from './FamousPlacesSection';
import {
  formatCoordinates,
  getDayCostBreakdown,
  parsePriceINR,
  syncTripPricing,
} from '../utils/pricing';

interface ItineraryViewProps {
  trip: TripPlan;
  onUpdateTrip: (updated: TripPlan) => void;
}

const CATEGORY_COLORS: Record<ActivityCategory, { bg: string; text: string; border: string }> = {
  Culture: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Sightseeing: { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' },
  Dining: { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  Nature: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Nightlife: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  Transit: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
  Relax: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
};

export const ItineraryView: React.FC<ItineraryViewProps> = ({ trip, onUpdateTrip }) => {
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showMap, setShowMap] = useState(true);

  // New activity form states
  const [newTitle, setNewTitle] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newTimeSlot, setNewTimeSlot] = useState('Afternoon (14:00 - 17:00)');
  const [newCategory, setNewCategory] = useState<ActivityCategory>('Sightseeing');
  const [newDescription, setNewDescription] = useState('');
  const [newCost, setNewCost] = useState('₹350');
  const [newTip, setNewTip] = useState('');

  const activeDay = trip.days.find(d => d.dayNumber === selectedDayNumber) || trip.days[0];

  // Reset selected day to Day 1 whenever a new trip is generated or selected
  useEffect(() => {
    setSelectedDayNumber(1);
  }, [trip.id]);

  const toggleActivityCompletion = (activityId: string) => {
    const updatedDays = trip.days.map(day => {
      if (day.dayNumber !== activeDay?.dayNumber) return day;
      return {
        ...day,
        activities: day.activities.map(act => {
          if (act.id === activityId) {
            return { ...act, completed: !act.completed };
          }
          return act;
        })
      };
    });
    onUpdateTrip({ ...trip, days: updatedDays });
  };

  const handleSwapActivity = async (activity: Activity) => {
    setSwappingId(activity.id);
    try {
      const res = await fetch(apiUrl('/api/regenerate-activity'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: trip.destination,
          centerCoordinates: trip.centerCoordinates,
          currentActivity: activity,
          preference: 'Give me a fresh, exciting alternative for this time slot in Indian Rupees'
        })
      });
      const data = await res.json();
      if (data.alternative) {
        const alt = data.alternative;
        const parsedPrice = parsePriceINR(alt.estimatedCost, alt.estimatedPriceINR);
        const updatedDays = trip.days.map(day => {
          if (day.dayNumber !== activeDay?.dayNumber) return day;
          return {
            ...day,
            activities: day.activities.map(act => {
              if (act.id === activity.id) {
                return {
                  ...alt,
                  id: `act-${activeDay.dayNumber}-${Date.now()}`,
                  timeSlot: activity.timeSlot,
                  estimatedPriceINR: parsedPrice,
                  estimatedCost: alt.estimatedCost || (parsedPrice === 0 ? 'Free Entry' : `₹${parsedPrice.toLocaleString('en-IN')}`),
                  completed: false
                };
              }
              return act;
            })
          };
        });
        onUpdateTrip(syncTripPricing({ ...trip, days: updatedDays }));
      }
    } catch (e) {
      console.error('Failed to swap activity', e);
    } finally {
      setSwappingId(null);
    }
  };

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !activeDay) return;

    const baseLat = trip.centerCoordinates?.lat || 20.5937;
    const baseLng = trip.centerCoordinates?.lng || 78.9629;
    const trimmedCost = newCost.trim();
    const parsedPrice = parsePriceINR(trimmedCost);
    const formattedCost =
      trimmedCost.toLowerCase().includes('free') || parsedPrice === 0
        ? 'Free Entry'
        : trimmedCost.startsWith('₹')
          ? trimmedCost
          : `₹${trimmedCost}`;

    const newAct: Activity = {
      id: `custom-act-${Date.now()}`,
      title: newTitle.trim(),
      location: newLocation.trim() || trip.destination,
      timeSlot: newTimeSlot,
      category: newCategory,
      description: newDescription.trim() || 'Custom planned activity.',
      estimatedCost: formattedCost,
      estimatedPriceINR: parsedPrice,
      coordinates: {
        lat: Number((baseLat + (Math.random() * 0.024 - 0.012)).toFixed(5)),
        lng: Number((baseLng + (Math.random() * 0.024 - 0.012)).toFixed(5))
      },
      proTip: newTip.trim() || 'Enjoy the experience!',
      completed: false
    };

    const updatedDays = trip.days.map(day => {
      if (day.dayNumber !== activeDay.dayNumber) return day;
      return {
        ...day,
        activities: [...day.activities, newAct]
      };
    });

    onUpdateTrip(syncTripPricing({ ...trip, days: updatedDays }));
    setIsAddModalOpen(false);
    setNewTitle('');
    setNewLocation('');
    setNewDescription('');
    setNewTip('');
  };

  const totalActivities = trip.days.reduce((acc, d) => acc + d.activities.length, 0);
  const completedActivities = trip.days.reduce((acc, d) => acc + d.activities.filter(a => a.completed).length, 0);
  const completionPercent = totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;

  // Accurate daily cost breakdown (Activities + Hotel share + Food/Local Transit)
  const dayCost = activeDay ? getDayCostBreakdown(trip, activeDay) : null;
  const totalBudgetINR = trip.budgetBreakdown?.estimatedTotal || 0;
  const avgPerDayINR = Math.round(totalBudgetINR / Math.max(trip.days.length || trip.daysCount || 1, 1));

  return (
    <div className="space-y-6">
      {/* Trip Overview Card */}
      <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/30 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              {trip.destination}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
              {trip.daysCount} Days
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/30">
              {trip.travelStyle}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
              {trip.pace} Pace
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 font-mono">
              ₹ INR
            </span>
            {trip.startDate && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                {trip.startDate}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
            {trip.tagline || trip.title}
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-3xl mb-6">
            {trip.destinationSummary}
          </p>

          {/* Quick Insights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5">
              <Sun className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-xs">Best Season & Climate:</span>
                <span className="text-slate-200 font-medium">{trip.bestTimeToVisit || 'October to March'}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-xs">Weather Overview:</span>
                <span className="text-slate-200 font-medium">{trip.weatherOverview}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-4 h-4 text-emerald-400 font-bold text-sm shrink-0">₹</span>
              <div>
                <span className="text-slate-400 block text-xs">Estimated Trip Budget ({trip.budgetLevel}):</span>
                <span className="text-emerald-300 font-bold text-sm sm:text-base">
                  ₹{totalBudgetINR.toLocaleString('en-IN')}{' '}
                  <span className="text-xs font-semibold text-sky-300">
                    (~₹{avgPerDayINR.toLocaleString('en-IN')}/day)
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5-Day Weather Forecast Widget */}
      <WeatherWidget
        destination={trip.destination}
        coordinates={trip.centerCoordinates}
        forecast={trip.weatherForecast}
        onForecastUpdated={(f) => onUpdateTrip({ ...trip, weatherForecast: f })}
      />

      {/* Days Tabs Navigation & Progress Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Compass className="w-4 h-4 text-sky-600" />
              Day-by-Day Schedule & Route
            </h2>
            <p className="text-xs text-slate-500">
              Select a day to view sights, interactive map, price estimates in ₹, and insider tips
            </p>
          </div>

          {/* Map Toggle & Completion Meter */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMap(!showMap)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 text-sky-600" />
              <span>{showMap ? 'Hide Route Map' : 'Show Route Map'}</span>
              {showMap ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <div className="text-right">
              <div className="text-xs font-semibold text-slate-700">
                {completedActivities} of {totalActivities} spots checked
              </div>
              <div className="text-2xs text-slate-400">{completionPercent}% journey completed</div>
            </div>
            <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-500 rounded-full"
                style={{ width: `${completionPercent}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Day Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {trip.days.map((day) => {
            const isSelected = day.dayNumber === selectedDayNumber;
            const dayCompleted = day.activities.every(a => a.completed) && day.activities.length > 0;
            return (
              <button
                key={day.dayNumber}
                type="button"
                onClick={() => setSelectedDayNumber(day.dayNumber)}
                className={`px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm whitespace-nowrap transition flex items-center gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>Day {day.dayNumber}</span>
                {dayCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <span className={`text-2xs px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-sky-700 text-sky-100' : 'bg-slate-200 text-slate-500'}`}>
                    {day.activities.length} spots
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Map View */}
      {showMap && (
        <InteractiveMap
          trip={trip}
          selectedDayNumber={selectedDayNumber}
        />
      )}

      {/* Selected Day Content */}
      {activeDay && (
        <div className="space-y-4">
          {/* Day Theme Banner */}
          <div className="bg-sky-50/70 border border-sky-100 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-2.5 py-1 rounded-md">
                  Day {activeDay.dayNumber} Theme
                </span>
                {dayCost && (
                  <>
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-100/90 px-2.5 py-1 rounded-md border border-emerald-200">
                      Full Day Cost: ₹{dayCost.totalDayCost.toLocaleString('en-IN')} / day
                    </span>
                    <span className="text-2xs font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                      Activities: ₹{dayCost.activitiesCost.toLocaleString('en-IN')} • Stay: ₹{dayCost.accommodationPerDay.toLocaleString('en-IN')} • Food/Local: ₹{dayCost.foodAndLocalPerDay.toLocaleString('en-IN')}
                    </span>
                  </>
                )}
              </div>
              <h3 className="text-lg font-bold text-slate-800">{activeDay.theme}</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-sky-200 text-sky-700 font-semibold text-xs transition shadow-2xs self-start sm:self-auto cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Activity to Day {activeDay.dayNumber}
            </button>
          </div>

          {/* Activities List */}
          <div className="space-y-4">
            {activeDay.activities.map((activity, index) => {
              const catConfig = CATEGORY_COLORS[activity.category] || CATEGORY_COLORS.Sightseeing;
              const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${activity.title} ${activity.location}`)}`;
              const isSwapping = swappingId === activity.id;

              return (
                <div
                  key={activity.id}
                  className={`bg-white rounded-2xl border transition-all duration-200 p-5 shadow-xs relative ${
                    activity.completed
                      ? 'border-emerald-200 bg-emerald-50/20 opacity-80'
                      : 'border-slate-200 hover:border-sky-300 hover:shadow-md'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    {/* Left: Completion Toggle & Title */}
                    <div className="flex items-start gap-3.5 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleActivityCompletion(activity.id)}
                        className="mt-1 text-slate-400 hover:text-emerald-600 transition shrink-0 cursor-pointer"
                        title={activity.completed ? 'Mark as pending' : 'Mark as completed'}
                      >
                        {activity.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {activity.timeSlot}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${catConfig.bg} ${catConfig.text} ${catConfig.border}`}
                          >
                            {activity.category}
                          </span>
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                            <span>Cost:</span>
                            <span>{activity.estimatedCost}</span>
                          </span>
                        </div>

                        <h4
                          className={`text-base font-bold ${
                            activity.completed ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {activity.title}
                        </h4>

                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {activity.description}
                        </p>

                        {/* Location Link & Coordinates */}
                        <div className="pt-1 flex items-center gap-3 flex-wrap">
                          <a
                            href={mapsSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-800 hover:underline"
                          >
                            <MapPin className="w-3.5 h-3.5 text-rose-500" />
                            <span>{activity.location}</span>
                            <ExternalLink className="w-3 h-3 ml-0.5 text-sky-400" />
                          </a>

                          {activity.coordinates && (
                            <span className="text-2xs text-slate-400 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                              {formatCoordinates(activity.coordinates)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Swap / AI Suggest Alternative */}
                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      <button
                        type="button"
                        disabled={isSwapping}
                        onClick={() => handleSwapActivity(activity)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
                        title="Ask Gemini for an alternative activity"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isSwapping ? 'animate-spin' : ''}`} />
                        <span>{isSwapping ? 'Regenerating...' : 'Swap Activity'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Pro Tip Callout */}
                  {activity.proTip && (
                    <div className="mt-3.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-900">
                      <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-semibold text-amber-950">Local Secret: </strong>
                        {activity.proTip}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Famous Places Which We Have to Visit (Confirmed List) */}
      <FamousPlacesSection
        trip={trip}
        onUpdateTrip={onUpdateTrip}
      />

      {/* Add Custom Activity Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-bold text-slate-800">
                Add Activity to Day {activeDay?.dayNumber}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddActivity} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Activity Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Masala Chai at historic teahouse"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Time Slot
                  </label>
                  <input
                    type="text"
                    value={newTimeSlot}
                    onChange={(e) => setNewTimeSlot(e.target.value)}
                    placeholder="e.g. Morning (10:00 - 12:00)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ActivityCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
                  >
                    <option value="Sightseeing">Sightseeing</option>
                    <option value="Culture">Culture</option>
                    <option value="Dining">Dining</option>
                    <option value="Nature">Nature</option>
                    <option value="Nightlife">Nightlife</option>
                    <option value="Transit">Transit</option>
                    <option value="Relax">Relax</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location / Address
                </label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g. Central Market, Jaipur"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="What will you experience here?"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estimated Cost in ₹
                  </label>
                  <input
                    type="text"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    placeholder="e.g. ₹350 or Free"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pro Tip
                  </label>
                  <input
                    type="text"
                    value={newTip}
                    onChange={(e) => setNewTip(e.target.value)}
                    placeholder="e.g. Best photo angle at sunrise"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
