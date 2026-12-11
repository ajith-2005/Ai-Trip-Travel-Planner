import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { TripPlan, Coordinates } from '../types';
import { Compass, LocateFixed } from 'lucide-react';
import { getAerialDistanceKm, isValidCoordinate } from '../utils/pricing';

interface InteractiveMapProps {
  trip: TripPlan;
  selectedDayNumber: number;
  onSelectActivity?: (activityId: string) => void;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const FALLBACK_OFFSETS = [
  { dLat: 0.012, dLng: 0.010 },
  { dLat: -0.006, dLng: -0.009 },
  { dLat: -0.011, dLng: 0.013 },
  { dLat: 0.009, dLng: -0.013 },
  { dLat: 0.016, dLng: -0.004 },
  { dLat: -0.014, dLng: -0.011 },
];

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  trip,
  selectedDayNumber,
  onSelectActivity,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const markersByIdRef = useRef<Record<string, L.Marker>>({});
  const lastBoundsRef = useRef<L.LatLngBounds | null>(null);
  const [viewMode, setViewMode] = useState<'day' | 'all'>('day');

  const activeDay = useMemo(
    () => trip.days.find((d) => d.dayNumber === selectedDayNumber) || trip.days[0],
    [trip.days, selectedDayNumber]
  );

  const activitiesToDisplay = useMemo(
    () => (viewMode === 'day' ? activeDay?.activities || [] : trip.days.flatMap((d) => d.activities)),
    [viewMode, activeDay, trip.days]
  );

  const cityCenter: Coordinates = useMemo(() => {
    if (isValidCoordinate(trip.centerCoordinates)) {
      return trip.centerCoordinates;
    }
    const firstValid = trip.days
      .flatMap((d) => d.activities)
      .find((a) => isValidCoordinate(a.coordinates));
    if (firstValid?.coordinates) return firstValid.coordinates;
    return { lat: 20.5937, lng: 78.9629 };
  }, [trip.centerCoordinates, trip.days]);

  // 1. Initialize Leaflet map once and clean up on unmount
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([cityCenter.lat, cityCenter.lng], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      routePolylineRef.current = null;
      markersByIdRef.current = {};
    };
  }, []);

  // 2. Render markers & route whenever trip, day, or view mode changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    markersByIdRef.current = {};
    if (routePolylineRef.current) {
      map.removeLayer(routePolylineRef.current);
      routePolylineRef.current = null;
    }

    const points: [number, number][] = [];

    activitiesToDisplay.forEach((activity, idx) => {
      const offset = FALLBACK_OFFSETS[idx % FALLBACK_OFFSETS.length];
      let lat = cityCenter.lat + offset.dLat;
      let lng = cityCenter.lng + offset.dLng;

      // Trust activity coordinate only if it is valid and within 120 km of the trip destination
      if (
        isValidCoordinate(activity.coordinates) &&
        getAerialDistanceKm(activity.coordinates, cityCenter) <= 120
      ) {
        lat = activity.coordinates.lat;
        lng = activity.coordinates.lng;
      }

      // Slightly separate duplicate overlapping pins so every number is clickable
      const hasDuplicate = points.some(
        ([pLat, pLng]) => Math.abs(pLat - lat) < 0.0003 && Math.abs(pLng - lng) < 0.0003
      );
      if (hasDuplicate) {
        lat += 0.0018 * ((idx % 3) + 1);
        lng += 0.0018 * ((idx % 2) === 0 ? 1 : -1);
      }

      points.push([lat, lng]);

      const isCompleted = activity.completed;
      const pinColor = isCompleted ? '#10b981' : '#0284c7';
      const markerHtml = `
        <div style="position: relative; display: flex; align-items: center; justify-content: center;">
          <div style="
            background: ${pinColor};
            color: #ffffff;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            font-size: 13px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.28);
            border: 2px solid #ffffff;
          ">
            ${idx + 1}
          </div>
          <div style="
            position: absolute;
            bottom: -6px;
            left: 50%;
            transform: translateX(-50%);
            width: 0;
            height: 0;
            border-left: 5px solid transparent;
            border-right: 5px solid transparent;
            border-top: 6px solid ${pinColor};
          "></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: markerHtml,
        iconSize: [32, 38],
        iconAnchor: [16, 38],
        popupAnchor: [0, -38],
      });

      const mapsQuery = encodeURIComponent(`${activity.title} ${activity.location}`);
      const popupContent = `
        <div style="font-family: inherit; min-width: 210px; padding: 4px;">
          <div style="font-size: 11px; font-weight: 700; color: #0284c7; text-transform: uppercase;">
            ${escapeHtml(activity.timeSlot)} • ${escapeHtml(activity.category)}
          </div>
          <h4 style="margin: 4px 0 2px 0; font-size: 14px; font-weight: 700; color: #0f172a;">
            ${escapeHtml(activity.title)}
          </h4>
          <div style="font-size: 12px; color: #475569; margin-bottom: 6px;">
            ${escapeHtml(activity.location)}
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 6px; padding-top: 6px; border-top: 1px solid #f1f5f9;">
            <span style="font-weight: 700; color: #16a34a; font-size: 12px;">
              ${escapeHtml(activity.estimatedCost || 'Free Entry')}
            </span>
            <a href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}"
               target="_blank"
               rel="noopener noreferrer"
               style="color: #0284c7; font-size: 11px; font-weight: 600; text-decoration: none;">
              Google Maps ↗
            </a>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: customIcon })
        .bindPopup(popupContent)
        .addTo(markersLayer);

      markersByIdRef.current[activity.id] = marker;

      marker.on('click', () => {
        if (onSelectActivity) {
          onSelectActivity(activity.id);
        }
      });
    });

    if (points.length > 1) {
      routePolylineRef.current = L.polyline(points, {
        color: '#0284c7',
        weight: 3.5,
        opacity: 0.85,
        dashArray: '6, 8',
      }).addTo(map);
    }

    if (points.length === 1) {
      lastBoundsRef.current = null;
      map.setView(points[0], 13, { animate: true });
    } else if (points.length > 1) {
      const bounds = L.latLngBounds(points);
      lastBoundsRef.current = bounds;
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    } else {
      lastBoundsRef.current = null;
      map.setView([cityCenter.lat, cityCenter.lng], 12);
    }

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [activitiesToDisplay, cityCenter, onSelectActivity]);

  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (lastBoundsRef.current) {
      map.fitBounds(lastBoundsRef.current, { padding: [50, 50], maxZoom: 14 });
    } else {
      map.setView([cityCenter.lat, cityCenter.lng], 12, { animate: true });
    }
  };

  const handleFocusStop = (activityId: string) => {
    const map = mapInstanceRef.current;
    const marker = markersByIdRef.current[activityId];
    if (map && marker) {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14), { animate: true });
      marker.openPopup();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      {/* Top Map Toolbar */}
      <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-800">
              {viewMode === 'day'
                ? `Day ${activeDay?.dayNumber || selectedDayNumber} Map • ${trip.destination.split(',')[0]}`
                : `Full Trip Route • ${trip.destination.split(',')[0]}`}
            </h3>
            <p className="text-2xs text-slate-500">
              {activitiesToDisplay.length} verified spots plotted • Click any pin or stop below to focus
            </p>
          </div>
        </div>

        {/* View Toggle & Recenter */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRecenter}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer"
            title="Recenter map on destination"
          >
            <LocateFixed className="w-3.5 h-3.5 text-sky-600" />
            <span className="hidden sm:inline">Recenter</span>
          </button>

          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'day'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Day {activeDay?.dayNumber || selectedDayNumber}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Days
            </button>
          </div>
        </div>
      </div>

      {/* Leaflet Map Canvas */}
      <div
        ref={mapContainerRef}
        className="w-full h-[360px] sm:h-[420px] z-10 min-h-[340px]"
      />

      {/* Interactive Spots Legend Bar */}
      <div className="p-3 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <span className="text-2xs font-bold uppercase tracking-wider text-slate-400 shrink-0">
          Stops:
        </span>
        {activitiesToDisplay.map((act, idx) => (
          <button
            key={act.id}
            type="button"
            onClick={() => handleFocusStop(act.id)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs shrink-0 transition cursor-pointer"
          >
            <span className="w-4 h-4 rounded-full bg-sky-600 text-white text-2xs font-bold flex items-center justify-center">
              {idx + 1}
            </span>
            <span className="font-medium text-slate-800 max-w-[140px] truncate">{act.title}</span>
            <span className="text-2xs font-bold text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded">
              {act.estimatedCost || 'Free'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
