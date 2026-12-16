export type ActivityCategory = 'Culture' | 'Sightseeing' | 'Dining' | 'Nature' | 'Nightlife' | 'Transit' | 'Relax';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Activity {
  id: string;
  timeSlot: string;
  title: string;
  description: string;
  location: string;
  category: ActivityCategory;
  estimatedCost: string; // e.g. "₹350 - ₹500" or "₹1,200"
  estimatedPriceINR?: number; // numerical value for math summation
  proTip: string;
  coordinates?: Coordinates;
  completed?: boolean;
}

export interface DayPlan {
  dayNumber: number;
  theme: string;
  estimatedDayCostINR?: number;
  activities: Activity[];
}

export interface BudgetBreakdown {
  currency: string; // e.g. "INR"
  symbol: string; // "₹"
  intercityTransitEstimated?: number;
  accommodation: number;
  foodAndDining: number;
  activitiesAndPasses: number;
  transportation: number;
  bufferAndGifts: number;
  estimatedTotal: number;
}

export interface PackingCategory {
  name: string;
  items: { id: string; text: string; packed: boolean }[];
}

export interface UsefulPhrase {
  phrase: string;
  translation: string;
}

export interface LocalTips {
  etiquette: string[];
  mustTryFoods: string[];
  safetyTips: string[];
  usefulPhrases: UsefulPhrase[];
}

export interface ExpenseItem {
  id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
}

export interface TrainClassCost {
  className: string; // e.g. "Sleeper (SL)", "3rd AC (3A)", "2nd AC (2A)", "Vande Bharat / 1st AC"
  priceINR: number;
}

export interface TransitOption {
  mode: 'flight' | 'train' | 'bus' | 'car' | 'bike';
  title: string;
  iconName: string;
  duration: string;
  priceRangeFormatted: string;
  estimatedCostINR: number;
  distanceKm?: number;
  fuelCostINR?: number;
  tollTaxINR?: number;
  trainClasses?: TrainClassCost[];
  operatorsOrAirlines?: string[];
  routeHighway?: string;
  highlights: string[];
  bookingTip: string;
}

export interface IntercityTransit {
  originCity: string;
  destinationCity: string;
  distanceKm: number;
  selectedMode: 'flight' | 'train' | 'bus' | 'car' | 'bike';
  options: {
    flight: TransitOption;
    train: TransitOption;
    bus: TransitOption;
    car: TransitOption;
    bike: TransitOption;
  };
}

export interface TripPlan {
  id: string;
  title: string;
  originCity: string; // "Our City" / Departure point
  destination: string; // "Final Destination"
  centerCoordinates?: Coordinates;
  startDate?: string;
  endDate?: string;
  daysCount: number;
  travelStyle: string;
  pace: string;
  partySize: string;
  budgetLevel: string;
  currency: string;
  currencySymbol: string;
  interests?: string;
  dietary?: string;
  destinationSummary: string;
  tagline: string;
  bestTimeToVisit: string;
  weatherOverview: string;
  currencyTips: string;
  budgetBreakdown: BudgetBreakdown;
  intercityTransit?: IntercityTransit;
  days: DayPlan[];
  packingCategories: PackingCategory[];
  localTips: LocalTips;
  expenses: ExpenseItem[];
  customNotes?: string;
  createdAt: number;
  weatherForecast?: DayWeatherForecast[];
  famousMustVisitPlaces?: FamousPlace[];
}

export interface DayWeatherForecast {
  dayName: string;
  dateStr: string;
  tempMaxC: number;
  tempMinC: number;
  condition: string;
  weatherCode?: number;
  icon: 'sun' | 'cloud' | 'rain' | 'cloud-sun' | 'wind';
  humidity: number;
  precipitationChance: number;
  uvIndex: string;
  clothingAdvice: string;
}

export interface FamousPlace {
  id: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  estimatedCostINR: string;
  suggestedDuration: string;
  bestTimeToVisit: string;
  mustDoHighlight: string;
  location: string;
  coordinates?: Coordinates;
  confirmedVisit: boolean; // Confirmed status for the visit
}

export interface CityPreset {
  name: string;
  stateOrCountry: string;
  category: 'Metros' | 'Heritage' | 'Hill Stations' | 'Beaches' | 'Spiritual' | 'International';
  coordinates: Coordinates;
  popularFor: string;
  suggestedDays: number;
  avgDailyBudgetINR: number;
}

export type AppPlatform = 'web' | 'desktop-app' | 'mobile-pwa' | 'android-app';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'traveler' | 'admin';
  preferredOrigin?: string;
  lastPlatform: AppPlatform;
  createdAt: string;
  lastLoginAt: string;
}

export interface AuthSessionResponse {
  user: AuthUser;
  token: string;
}

declare global {
  interface Window {
    desktopApp?: {
      platform: 'desktop-app';
      version: string;
      openInBrowser?: (url: string) => void;
    };
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}
