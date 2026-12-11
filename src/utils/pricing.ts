import { Activity, Coordinates, DayPlan, TripPlan } from '../types';

/**
 * Safely parse an INR price from either an explicit numeric field or a formatted cost string.
 * Handles "Free", "Free Entry", "₹300 - ₹500" (midpoint -> 400), "₹1,200", etc.
 */
export function parsePriceINR(costStr?: string, explicitNum?: number): number {
  if (typeof explicitNum === 'number' && Number.isFinite(explicitNum) && explicitNum >= 0) {
    // If string explicitly says Free Entry without a paid option, treat 0 as 0
    return Math.round(explicitNum);
  }

  if (!costStr || typeof costStr !== 'string') return 0;

  const trimmed = costStr.trim();
  const lower = trimmed.toLowerCase();

  // Extract all numbers (allowing Indian comma grouping like 1,200 or 12,500)
  const matches = trimmed.match(/\d[\d,]*/g);
  if (!matches || matches.length === 0) {
    return 0;
  }

  const nums = matches
    .map((m) => parseInt(m.replace(/,/g, ''), 10))
    .filter((n) => Number.isFinite(n) && n >= 0);

  if (nums.length === 0) return 0;

  // If the string explicitly begins with "free" and mentions an optional small fee in parentheses
  if (lower.startsWith('free') && nums.length > 0 && !lower.includes('pass')) {
    return 0;
  }

  // Range like "₹300 - ₹500" -> average midpoint (400)
  if (nums.length >= 2 && /[-–to]/i.test(trimmed)) {
    return Math.round((nums[0] + nums[1]) / 2);
  }

  return nums[0];
}

/**
 * Extract traveler count from partySize label (e.g. "Solo", "Couple", "Family", "Friends Group").
 */
export function getPartyCount(partySize?: string): number {
  if (!partySize) return 2;
  const lower = partySize.toLowerCase();
  if (lower.includes('solo') || lower.includes('1')) return 1;
  if (lower.includes('couple') || lower.includes('2')) return 2;
  if (lower.includes('3')) return 3;
  if (lower.includes('family') || lower.includes('group') || lower.includes('4')) return 4;
  return 2;
}

/**
 * Validate whether a Coordinates object has finite, non-zero real-world lat/lng values.
 */
export function isValidCoordinate(coord?: Coordinates | null): coord is Coordinates {
  if (!coord) return false;
  const { lat, lng } = coord;
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

/**
 * Haversine aerial distance in kilometers between two coordinates.
 */
export function getAerialDistanceKm(c1: Coordinates, c2: Coordinates): number {
  const R = 6371;
  const dLat = ((c2.lat - c1.lat) * Math.PI) / 180;
  const dLng = ((c2.lng - c1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((c1.lat * Math.PI) / 180) *
      Math.cos((c2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Sum the activities cost for a given DayPlan in INR.
 */
export function getDayActivitiesCostINR(day: DayPlan): number {
  return (day.activities || []).reduce(
    (sum, act: Activity) => sum + parsePriceINR(act.estimatedCost, act.estimatedPriceINR),
    0
  );
}

export interface DayCostBreakdown {
  activitiesCost: number;
  accommodationPerDay: number;
  foodAndLocalPerDay: number;
  totalDayCost: number;
}

/**
 * Compute an exact, transparent daily money breakdown that stays consistent with the trip budget.
 */
export function getDayCostBreakdown(trip: TripPlan, day: DayPlan): DayCostBreakdown {
  const totalDays = Math.max(trip.days?.length || trip.daysCount || 1, 1);
  const budget = trip.budgetBreakdown;

  const activitiesCost = getDayActivitiesCostINR(day);
  const accommodationPerDay = Math.round((budget?.accommodation || 0) / totalDays);
  const transportPerDay = Math.round((budget?.transportation || 0) / totalDays);
  const bufferPerDay = Math.round((budget?.bufferAndGifts || 0) / totalDays);

  // Separate dining activities from sightseeing activities so meals aren't double-counted
  const diningInActivities = (day.activities || [])
    .filter((a) => a.category === 'Dining')
    .reduce((sum, a) => sum + parsePriceINR(a.estimatedCost, a.estimatedPriceINR), 0);

  const plannedFoodPerDay = Math.round((budget?.foodAndDining || 0) / totalDays);
  const extraMealsPerDay = Math.max(0, plannedFoodPerDay - diningInActivities);

  const foodAndLocalPerDay = extraMealsPerDay + transportPerDay + bufferPerDay;
  const totalDayCost = activitiesCost + accommodationPerDay + foodAndLocalPerDay;

  return {
    activitiesCost,
    accommodationPerDay,
    foodAndLocalPerDay,
    totalDayCost,
  };
}

/**
 * Recalculate each day's estimatedDayCostINR and synchronize budgetBreakdown totals cleanly.
 */
export function syncTripPricing(trip: TripPlan): TripPlan {
  const totalDays = Math.max(trip.days?.length || trip.daysCount || 1, 1);

  const updatedDays = (trip.days || []).map((day) => {
    const breakdown = getDayCostBreakdown(trip, day);
    return {
      ...day,
      estimatedDayCostINR: breakdown.totalDayCost,
    };
  });

  const nonDiningActivitiesTotal = updatedDays.reduce(
    (sum, day) =>
      sum +
      day.activities
        .filter((a) => a.category !== 'Dining')
        .reduce((s, a) => s + parsePriceINR(a.estimatedCost, a.estimatedPriceINR), 0),
    0
  );

  const diningActivitiesTotal = updatedDays.reduce(
    (sum, day) =>
      sum +
      day.activities
        .filter((a) => a.category === 'Dining')
        .reduce((s, a) => s + parsePriceINR(a.estimatedCost, a.estimatedPriceINR), 0),
    0
  );

  const budget = trip.budgetBreakdown;
  const accommodation = Math.max(0, Math.round(budget?.accommodation || totalDays * 3000));
  const foodAndDining = Math.max(
    Math.round(budget?.foodAndDining || totalDays * 1200),
    diningActivitiesTotal
  );
  const activitiesAndPasses = Math.max(
    nonDiningActivitiesTotal,
    Math.round(budget?.activitiesAndPasses || 0)
  );
  const transportation = Math.max(0, Math.round(budget?.transportation || totalDays * 600));
  const bufferAndGifts = Math.max(0, Math.round(budget?.bufferAndGifts || totalDays * 600));
  const estimatedTotal =
    accommodation + foodAndDining + activitiesAndPasses + transportation + bufferAndGifts;

  const syncedTrip: TripPlan = {
    ...trip,
    daysCount: updatedDays.length || trip.daysCount,
    budgetBreakdown: {
      ...budget,
      currency: 'INR',
      symbol: '₹',
      accommodation,
      foodAndDining,
      activitiesAndPasses,
      transportation,
      bufferAndGifts,
      estimatedTotal,
    },
    days: updatedDays,
  };

  // Re-run day estimated totals against the finalized budgetBreakdown
  syncedTrip.days = syncedTrip.days.map((day) => ({
    ...day,
    estimatedDayCostINR: getDayCostBreakdown(syncedTrip, day).totalDayCost,
  }));

  return syncedTrip;
}

/**
 * Format coordinates with accurate N/S and E/W hemisphere markers.
 */
export function formatCoordinates(coord: Coordinates): string {
  const latDir = coord.lat >= 0 ? 'N' : 'S';
  const lngDir = coord.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(coord.lat).toFixed(4)}° ${latDir}, ${Math.abs(coord.lng).toFixed(4)}° ${lngDir}`;
}
