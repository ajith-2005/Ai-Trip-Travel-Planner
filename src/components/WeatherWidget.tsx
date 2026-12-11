import React, { useState, useEffect } from 'react';
import { DayWeatherForecast, Coordinates } from '../types';
import { fetch5DayWeather } from '../utils/weatherService';
import { 
  Sun, 
  CloudSun, 
  Cloud, 
  CloudRain, 
  Wind, 
  Droplets, 
  ShieldAlert, 
  Shirt, 
  RefreshCw, 
  Sparkles,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface WeatherWidgetProps {
  destination: string;
  coordinates?: Coordinates;
  forecast?: DayWeatherForecast[];
  onForecastUpdated?: (newForecast: DayWeatherForecast[]) => void;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({
  destination,
  coordinates,
  forecast: initialForecast,
  onForecastUpdated
}) => {
  const [forecasts, setForecasts] = useState<DayWeatherForecast[]>(initialForecast || []);
  const [loading, setLoading] = useState(!initialForecast || initialForecast.length === 0);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadWeather() {
      if (initialForecast && initialForecast.length > 0) {
        setForecasts(initialForecast);
      }

      setLoading(true);
      try {
        const data = await fetch5DayWeather(destination, coordinates);
        if (isMounted && data && data.length > 0) {
          setForecasts(data);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadWeather();

    return () => {
      isMounted = false;
    };
  }, [destination, coordinates?.lat, coordinates?.lng]);

  const handleRefresh = async () => {
    setLoading(true);
    const data = await fetch5DayWeather(destination, coordinates);
    setForecasts(data);
    setLoading(false);
    if (onForecastUpdated) {
      onForecastUpdated(data);
    }
  };

  const getWeatherIcon = (iconType: string) => {
    switch (iconType) {
      case 'sun': return <Sun className="w-6 h-6 text-amber-500 animate-spin-slow" />;
      case 'cloud-sun': return <CloudSun className="w-6 h-6 text-sky-500" />;
      case 'cloud': return <Cloud className="w-6 h-6 text-slate-400" />;
      case 'rain': return <CloudRain className="w-6 h-6 text-blue-500" />;
      case 'wind': return <Wind className="w-6 h-6 text-teal-500" />;
      default: return <Sun className="w-6 h-6 text-amber-500" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-sky-100 shadow-xs overflow-hidden transition-all duration-200">
      {/* Widget Header */}
      <div className="p-4 bg-gradient-to-r from-sky-50 via-indigo-50/50 to-slate-50 border-b border-sky-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
            <Sun className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                5-Day Weather Forecast • {destination.split(',')[0]}
              </h3>
              <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                Live Open-Meteo
              </span>
            </div>
            <p className="text-2xs text-slate-500">
              Daily temperatures, rain probability, and smart packing & clothing advice
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
            title="Refresh 5-Day Weather"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-sky-600' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
          >
            {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Widget Body */}
      {!isCollapsed && (
        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-sky-600 animate-spin" />
              <p className="text-xs text-slate-500">Fetching live weather data for {destination}...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
              {forecasts.map((day, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border transition-all duration-200 flex flex-col justify-between ${
                    idx === 0
                      ? 'bg-gradient-to-b from-sky-50/80 to-white border-sky-300 ring-2 ring-sky-400/20 shadow-2xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-2">
                    {/* Day & Date */}
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-800">
                        {day.dayName.split(' ')[0]}
                      </span>
                      <span className="text-2xs text-slate-400 font-medium">
                        {day.dayName.includes('(') ? day.dayName.split('(')[1].replace(')', '') : ''}
                      </span>
                    </div>

                    {/* Icon & Temp */}
                    <div className="flex items-center justify-between py-1">
                      <div>
                        {getWeatherIcon(day.icon)}
                      </div>
                      <div className="text-right">
                        <div className="text-base sm:text-lg font-extrabold text-slate-900">
                          {day.tempMaxC}°C
                        </div>
                        <div className="text-2xs text-slate-500 font-semibold">
                          Low: {day.tempMinC}°C
                        </div>
                      </div>
                    </div>

                    {/* Condition Label */}
                    <div className="text-xs font-semibold text-slate-700 truncate" title={day.condition}>
                      {day.condition}
                    </div>

                    {/* Rain & UV Badges */}
                    <div className="flex items-center gap-1.5 text-2xs pt-1 border-t border-slate-100">
                      <span className="inline-flex items-center gap-0.5 text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-medium">
                        <Droplets className="w-2.5 h-2.5 text-blue-500" />
                        {day.precipitationChance}% rain
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-medium">
                        {day.uvIndex}
                      </span>
                    </div>
                  </div>

                  {/* Clothing Advice */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-start gap-1.5 text-2xs text-slate-600 leading-tight">
                    <Shirt className="w-3 h-3 text-sky-600 shrink-0 mt-0.5" />
                    <span>{day.clothingAdvice}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
