import React, { useState } from 'react';
import { CITIES_DATABASE, CITY_CATEGORIES } from '../data/cities';
import { CityPreset } from '../types';
import { X, Search, MapPin, Compass, Calendar, ArrowRight, Sparkles, Building2, Mountain, Palmtree, Landmark, Globe } from 'lucide-react';

interface CityExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCity: (city: CityPreset) => void;
}

export const CityExplorerModal: React.FC<CityExplorerModalProps> = ({
  isOpen,
  onClose,
  onSelectCity
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Cities');

  if (!isOpen) return null;

  const filteredCities = CITIES_DATABASE.filter(city => {
    const matchesSearch = 
      city.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      city.stateOrCountry.toLowerCase().includes(searchTerm.toLowerCase()) ||
      city.popularFor.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory = selectedCategory === 'All Cities' || city.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Metros': return Building2;
      case 'Heritage': return Landmark;
      case 'Hill Stations': return Mountain;
      case 'Beaches': return Palmtree;
      case 'Spiritual': return Sparkles;
      case 'International': return Globe;
      default: return MapPin;
    }
  };

  return (
    <div
      data-testid="city-explorer-modal"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 my-6 flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="p-5 bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
              <Compass className="w-6 h-6 animate-spin-slow" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Explore All Cities & Destinations</h2>
              <p className="text-xs text-sky-200">
                Choose from iconic Indian metros, royal heritage cities, hill stations, beaches, or global escapes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="city-explorer-search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by city name, state, or sights (e.g. Hyderabad, Goa, Taj Mahal, Manali, Munnar)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {CITY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Cities Grid List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredCities.map((city) => {
              const Icon = getCategoryIcon(city.category);
              return (
                <div
                  key={city.name}
                  className="bg-white rounded-xl border border-slate-200 hover:border-sky-400 hover:shadow-md p-4 transition-all duration-200 flex flex-col justify-between group"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 group-hover:text-sky-600 transition">
                          {city.name}
                        </h4>
                        <div className="text-2xs font-medium text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{city.stateOrCountry}</span>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-md text-2xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1 shrink-0">
                        <Icon className="w-3 h-3 text-sky-600" />
                        {city.category}
                      </span>
                    </div>

                    <p className="text-2xs text-slate-600 line-clamp-2 leading-relaxed">
                      {city.popularFor}
                    </p>
                  </div>

                  {/* Budget & Action Row */}
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-2xs text-slate-400 font-medium">Daily Budget</div>
                      <div className="text-xs font-bold text-emerald-700">
                        ₹{city.avgDailyBudgetINR.toLocaleString()} / day
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCity(city)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 group-hover:bg-sky-600 text-sky-700 group-hover:text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <span>Plan Trip</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredCities.length === 0 && (
            <div className="text-center py-10 space-y-3 text-slate-500 text-xs sm:text-sm">
              <p>
                No destination found matching &quot;{searchTerm}&quot; in the curated list. You can still plan a complete itinerary for this city directly!
              </p>
              {searchTerm.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectCity({
                      name: searchTerm.trim(),
                      stateOrCountry: 'Custom Destination',
                      category: 'Heritage',
                      coordinates: { lat: 0, lng: 0 },
                      popularFor: 'Custom AI-planned sights, local food & interactive map',
                      suggestedDays: 3,
                      avgDailyBudgetINR: 3500
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  <span>Plan Trip to &quot;{searchTerm.trim()}&quot;</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 text-2xs text-slate-500 text-center">
          Showing {filteredCities.length} curated destinations with real coordinates, prices in Indian Rupees (₹), and smart itineraries.
        </div>
      </div>
    </div>
  );
};
