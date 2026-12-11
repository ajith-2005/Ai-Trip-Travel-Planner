import { IntercityTransit, TransitOption, TrainClassCost, Coordinates } from '../types';
import { CITIES_DATABASE } from '../data/cities';

// Helper to find coordinates for a city name
export function findCityCoordinates(cityName: string): Coordinates {
  const lower = cityName.toLowerCase();
  const matched = CITIES_DATABASE.find(c => 
    lower.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(lower)
  );
  if (matched) return matched.coordinates;

  // Approximate defaults for common Indian cities if not directly in database
  const knownCities: Record<string, Coordinates> = {
    hyderabad: { lat: 17.3850, lng: 78.4867 },
    delhi: { lat: 28.6139, lng: 77.2090 },
    mumbai: { lat: 18.9220, lng: 72.8347 },
    bengaluru: { lat: 12.9716, lng: 77.5946 },
    bangalore: { lat: 12.9716, lng: 77.5946 },
    chennai: { lat: 13.0827, lng: 80.2707 },
    kolkata: { lat: 22.5726, lng: 88.3639 },
    pune: { lat: 18.5204, lng: 73.8567 },
    ahmedabad: { lat: 23.0225, lng: 72.5714 },
    jaipur: { lat: 26.9124, lng: 75.7873 },
    lucknow: { lat: 26.8467, lng: 80.9462 },
    chandigarh: { lat: 30.7333, lng: 76.7794 },
    bhopal: { lat: 23.2599, lng: 77.4126 },
    patna: { lat: 25.5941, lng: 85.1376 },
    indore: { lat: 22.7196, lng: 75.8577 },
    nagpur: { lat: 21.1458, lng: 79.0882 },
    kochi: { lat: 9.9312, lng: 76.2673 },
    visakhapatnam: { lat: 17.6868, lng: 83.2185 },
    vizag: { lat: 17.6868, lng: 83.2185 },
    coimbatore: { lat: 11.0168, lng: 76.9558 },
    vijayawada: { lat: 16.5062, lng: 80.6480 },
    goa: { lat: 15.2993, lng: 74.1240 },
    surat: { lat: 21.1702, lng: 72.8311 },
  };

  const key = Object.keys(knownCities).find(k => lower.includes(k));
  if (key) return knownCities[key];

  return { lat: 17.3850, lng: 78.4867 }; // Default Hyderabad center
}

// Calculate Great Circle Distance in KM
export function calculateDistanceKm(c1: Coordinates, c2: Coordinates): number {
  const R = 6371; // Earth radius in km
  const dLat = (c2.lat - c1.lat) * (Math.PI / 180);
  const dLng = (c2.lng - c1.lng) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(c1.lat * (Math.PI / 180)) *
      Math.cos(c2.lat * (Math.PI / 180)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const crow = R * c;
  // Road distance is ~1.22x direct aerial distance in India
  return Math.max(Math.round(crow * 1.22), 60);
}

// Generate complete mode-by-mode transit comparison between Origin and Destination
export function calculateIntercityTransit(
  origin: string,
  destination: string,
  partySizeCount: number = 2,
  destCoordinates?: Coordinates
): IntercityTransit {
  const originCoord = findCityCoordinates(origin);
  const destCoord = destCoordinates || findCityCoordinates(destination);
  const distanceKm = calculateDistanceKm(originCoord, destCoord);

  // 1. Flight calculation
  const flightDurationHours = Math.max(1, Math.round(distanceKm / 550 * 10) / 10);
  const flightDurationStr = flightDurationHours < 2 
    ? `${Math.floor(flightDurationHours * 60)} mins`
    : `${Math.floor(flightDurationHours)}h ${Math.round((flightDurationHours % 1) * 60)}m`;

  let flightBase = 3200;
  if (distanceKm > 1500) flightBase = 5800;
  else if (distanceKm > 800) flightBase = 4400;
  else if (distanceKm < 300) flightBase = 2600;

  const flightMax = Math.round(flightBase * 1.5);
  const flightOption: TransitOption = {
    mode: 'flight',
    title: 'Commercial Flight (Air Travel)',
    iconName: 'Plane',
    duration: `${flightDurationStr} direct flight`,
    priceRangeFormatted: `₹${flightBase.toLocaleString('en-IN')} - ₹${flightMax.toLocaleString('en-IN')} per seat`,
    estimatedCostINR: flightBase,
    operatorsOrAirlines: ['IndiGo', 'Air India', 'Akasa Air', 'SpiceJet'],
    highlights: [
      'Fastest way to travel between major airports',
      'Includes 15kg check-in + 7kg cabin baggage',
      'Convenient web check-in & airport lounge access'
    ],
    bookingTip: 'Book 3-4 weeks ahead on MakeMyTrip / Cleartrip / Google Flights for lowest base fares.'
  };

  // 2. Train (Indian Railways / IRCTC)
  const trainHours = Math.max(2, Math.round((distanceKm / 70) * 10) / 10);
  const trainDurationStr = `${Math.floor(trainHours)}h ${Math.round((trainHours % 1) * 60)}m`;

  const sleeperFare = Math.max(220, Math.round(distanceKm * 0.55));
  const thirdACFare = Math.max(650, Math.round(distanceKm * 1.35));
  const secondACFare = Math.max(950, Math.round(distanceKm * 1.95));
  const firstACFare = Math.max(1600, Math.round(distanceKm * 2.85));

  const trainClasses: TrainClassCost[] = [
    { className: 'Sleeper Class (SL)', priceINR: sleeperFare },
    { className: '3rd AC (3A)', priceINR: thirdACFare },
    { className: '2nd AC (2A)', priceINR: secondACFare },
    { className: 'Vande Bharat / 1st AC', priceINR: firstACFare }
  ];

  const trainOption: TransitOption = {
    mode: 'train',
    title: 'Express / Vande Bharat Train (IRCTC)',
    iconName: 'Train',
    duration: `~${trainDurationStr} scenic train journey`,
    priceRangeFormatted: `₹${sleeperFare.toLocaleString('en-IN')} (SL) to ₹${thirdACFare.toLocaleString('en-IN')} (3A)`,
    estimatedCostINR: thirdACFare,
    trainClasses,
    operatorsOrAirlines: ['Vande Bharat Express', 'Rajdhani / Shatabdi', 'Superfast Express'],
    highlights: [
      'Scenic countryside panoramas & generous luggage allowance',
      'Comfortable overnight berths with bedrolls in AC coaches',
      'Pantry meals, chai, and snack service available on board'
    ],
    bookingTip: 'Book on IRCTC app 60 days before journey or use Tatkal quota 1 day prior at 10:00 AM (AC) / 11:00 AM (Non-AC).'
  };

  // 3. Inter-City Bus (AC Sleeper / Volvo)
  const busHours = Math.max(3, Math.round((distanceKm / 50) * 10) / 10);
  const busDurationStr = `${Math.floor(busHours)}h ${Math.round((busHours % 1) * 60)}m`;
  const busMinFare = Math.max(350, Math.round(distanceKm * 1.25));
  const busMaxFare = Math.max(650, Math.round(distanceKm * 1.85));

  const busOption: TransitOption = {
    mode: 'bus',
    title: 'Inter-City AC Sleeper / Volvo Bus',
    iconName: 'Bus',
    duration: `~${busDurationStr} road journey`,
    priceRangeFormatted: `₹${busMinFare.toLocaleString('en-IN')} - ₹${busMaxFare.toLocaleString('en-IN')} per berth`,
    estimatedCostINR: busMinFare,
    operatorsOrAirlines: ['IntrCity SmartBus', 'Zingbus', 'State RTC (KSRTC/TSRTC/RSRTC)', 'SRS Travels'],
    highlights: [
      'Convenient boarding points near city centers',
      'Overnight sleeper berths save on 1 night hotel expense',
      'Frequent departures every 30-60 minutes in evening'
    ],
    bookingTip: 'Book via RedBus or AbhiBus; choose upper single sleeper berths for maximum privacy.'
  };

  // 4. Own Car / Self-Drive Roadtrip
  const carHours = Math.max(2, Math.round((distanceKm / 65) * 10) / 10);
  const carDurationStr = `${Math.floor(carHours)}h ${Math.round((carHours % 1) * 60)}m`;
  
  // Petrol/Diesel: ~14 km/L mileage @ ₹102/litre = ~₹7.28/km
  const carFuel = Math.round((distanceKm / 14) * 102);
  // Toll taxes: ~₹1.65 per km on Indian Expressways/NH
  const carToll = Math.round(distanceKm * 1.65);
  const carTotalCost = carFuel + carToll;
  const carPerPersonCost = Math.round(carTotalCost / Math.max(partySizeCount, 1));

  const carOption: TransitOption = {
    mode: 'car',
    title: 'Own Car / Self-Drive Roadtrip',
    iconName: 'Car',
    duration: `~${carDurationStr} driving time`,
    priceRangeFormatted: `₹${carTotalCost.toLocaleString('en-IN')} total fuel & tolls (₹${carPerPersonCost.toLocaleString('en-IN')} per person for ${partySizeCount} travelers)`,
    estimatedCostINR: carTotalCost,
    distanceKm,
    fuelCostINR: carFuel,
    tollTaxINR: carToll,
    routeHighway: `National Highway via FASTag corridors (~${distanceKm} km)`,
    highlights: [
      `Total Distance: ${distanceKm} km on National Highway`,
      `Fuel Expense: ~₹${carFuel.toLocaleString('en-IN')} (at ~14 km/l mileage)`,
      `FASTag Highway Tolls: ~₹${carToll.toLocaleString('en-IN')}`,
      'Total freedom to stop at dhabas, scenic viewpoints, and village bazaars'
    ],
    bookingTip: 'Ensure FASTag balance is topped up with at least ₹2,000, check tire pressure, and carry essential car tools.'
  };

  // 5. Motorbike / Bike Roadtrip
  const bikeHours = Math.max(3, Math.round((distanceKm / 52) * 10) / 10);
  const bikeDurationStr = `${Math.floor(bikeHours)}h ${Math.round((bikeHours % 1) * 60)}m`;
  
  // Bike: ~38 km/L mileage @ ₹102/litre = ~₹2.68/km
  const bikeFuel = Math.round((distanceKm / 38) * 102);
  // Two-wheelers are toll-free on almost all National Highways in India!
  const bikeToll = 0;

  const bikeOption: TransitOption = {
    mode: 'bike',
    title: 'Motorbike / Enfield Road Trip',
    iconName: 'Bike',
    duration: `~${bikeDurationStr} riding time`,
    priceRangeFormatted: `₹${bikeFuel.toLocaleString('en-IN')} total petrol cost`,
    estimatedCostINR: bikeFuel,
    distanceKm,
    fuelCostINR: bikeFuel,
    tollTaxINR: bikeToll,
    routeHighway: `Scenic National Highway route (~${distanceKm} km)`,
    highlights: [
      `Total Riding Distance: ${distanceKm} km`,
      `Estimated Petrol Cost: ~₹${bikeFuel.toLocaleString('en-IN')} (at ~38 km/l mileage)`,
      'Toll Tax: ₹0 (Two-wheelers are Toll-Free on Indian National Highways!)',
      'Thrilling open-air adventure with winding ghats and roadside chai stops'
    ],
    bookingTip: 'Wear ISI/DOT certified helmet, riding jacket, knee guards, and take 15-minute hydration breaks every 90 minutes.'
  };

  // Pick default recommendation based on distance
  let defaultMode: 'flight' | 'train' | 'bus' | 'car' | 'bike' = 'train';
  if (distanceKm > 900) defaultMode = 'flight';
  else if (distanceKm <= 350) defaultMode = 'car';

  return {
    originCity: origin,
    destinationCity: destination,
    distanceKm,
    selectedMode: defaultMode,
    options: {
      flight: flightOption,
      train: trainOption,
      bus: busOption,
      car: carOption,
      bike: bikeOption
    }
  };
}
