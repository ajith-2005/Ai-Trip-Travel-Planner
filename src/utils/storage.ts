import { TripPlan } from '../types';
import { calculateIntercityTransit } from './transitCalculator';
import { FAMOUS_PLACES_DATABASE } from '../data/famousPlaces';
import { generateFallbackWeather } from './weatherService';

const STORAGE_KEY = 'ai_smart_travel_planner_trips_v4';
const ACTIVE_TRIP_KEY = 'ai_smart_travel_planner_active_id_v4';

function getTripsStorageKey(userId?: string): string {
  return userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
}

function getActiveTripStorageKey(userId?: string): string {
  return userId ? `${ACTIVE_TRIP_KEY}_${userId}` : ACTIVE_TRIP_KEY;
}

export function getSavedTrips(userId?: string): TripPlan[] {
  try {
    const raw = localStorage.getItem(getTripsStorageKey(userId));
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load trips from localStorage', e);
    return [];
  }
}

export function replaceAllSavedTrips(trips: TripPlan[], userId?: string): void {
  try {
    localStorage.setItem(getTripsStorageKey(userId), JSON.stringify(trips));
  } catch (e) {
    console.error('Failed to replace trips in localStorage', e);
  }
}

export function saveTrip(trip: TripPlan, userId?: string): void {
  try {
    const trips = getSavedTrips(userId);
    const index = trips.findIndex(t => t.id === trip.id);
    if (index >= 0) {
      trips[index] = trip;
    } else {
      trips.unshift(trip);
    }
    localStorage.setItem(getTripsStorageKey(userId), JSON.stringify(trips));
    localStorage.setItem(getActiveTripStorageKey(userId), trip.id);
  } catch (e) {
    console.error('Failed to save trip', e);
  }
}

export function deleteTrip(tripId: string, userId?: string): TripPlan[] {
  try {
    const trips = getSavedTrips(userId).filter(t => t.id !== tripId);
    localStorage.setItem(getTripsStorageKey(userId), JSON.stringify(trips));
    if (getActiveTripId(userId) === tripId) {
      const nextId = trips.length > 0 ? trips[0].id : '';
      localStorage.setItem(getActiveTripStorageKey(userId), nextId);
    }
    return trips;
  } catch (e) {
    console.error('Failed to delete trip', e);
    return [];
  }
}

export function getActiveTripId(userId?: string): string | null {
  return localStorage.getItem(getActiveTripStorageKey(userId));
}

export function setActiveTripId(tripId: string, userId?: string): void {
  localStorage.setItem(getActiveTripStorageKey(userId), tripId);
}

export const INITIAL_SAMPLE_TRIP: TripPlan = {
  id: 'trip-sample-jaipur',
  title: 'Royal Heritage & Palaces of Jaipur (The Pink City)',
  originCity: 'Hyderabad, Telangana, India',
  destination: 'Jaipur, Rajasthan, India',
  centerCoordinates: { lat: 26.9124, lng: 75.7873 },
  intercityTransit: calculateIntercityTransit('Hyderabad, Telangana, India', 'Jaipur, Rajasthan, India', 2),
  weatherForecast: generateFallbackWeather('Jaipur, Rajasthan, India', { lat: 26.9124, lng: 75.7873 }),
  famousMustVisitPlaces: FAMOUS_PLACES_DATABASE.jaipur,
  startDate: '2026-11-10',
  endDate: '2026-11-13',
  daysCount: 4,
  travelStyle: 'Cultural & Royal Heritage',
  pace: 'Balanced',
  partySize: 'Couple',
  budgetLevel: 'Moderate',
  currency: 'INR',
  currencySymbol: '₹',
  interests: 'Amber Fort, Hawa Mahal, Dal Baati Churma, Johari Bazaar handicrafts, rooftop sunset views',
  destinationSummary: 'Explore the majestic capital of Rajasthan, celebrated worldwide for its pink sandstone palaces, massive hilltop forts, UNESCO world heritage astronomical observatories, vibrant bazaars, and legendary culinary royalty.',
  tagline: 'Forts, Palaces & Royal Grandeur in the Pink City',
  bestTimeToVisit: 'October to March for sunny days, cool morning breezes (14°C - 26°C), and colorful desert festivals.',
  weatherOverview: 'Crisp pleasant days with mild evening chills. Carry light breathable cottons for daytime fort treks and a comfortable jacket/shawl for evenings.',
  currencyTips: 'Indian Rupee (INR - ₹). UPI (Google Pay, PhonePe, Paytm) QR codes work at virtually every shop, monument counter, and cafe. Keep ₹1,500 - ₹2,000 in physical cash for auto rickshaws and shoe deposit stands.',
  budgetBreakdown: {
    currency: 'INR',
    symbol: '₹',
    accommodation: 14000, // ₹3,500/night for 4 nights heritage Haveli
    foodAndDining: 6000,   // ₹1,500/day
    activitiesAndPasses: 3600, // Forts composite ticket & camera permits
    transportation: 3200, // AC cab / auto day packages
    bufferAndGifts: 4200, // Handlooms, blue pottery & sweets
    estimatedTotal: 31000
  },
  days: [
    {
      dayNumber: 1,
      theme: 'Walled Pink City, Royal Hawa Mahal & City Palace',
      estimatedDayCostINR: 2850,
      activities: [
        {
          id: 'act-j-1',
          timeSlot: 'Morning (08:30 - 10:30)',
          title: 'Hawa Mahal (Palace of Winds) & Wind View Cafe',
          description: 'Admire the 953 honeycombed jharokha windows built in 1799 for royal women to witness street processions. Sip morning masala chai at Wind View Cafe opposite the facade.',
          location: 'Hawa Mahal Rd, Badi Choupad, J.D.A. Market, Jaipur',
          category: 'Culture',
          estimatedCost: '₹50 entry ticket (₹200 for composite pass)',
          estimatedPriceINR: 200,
          coordinates: { lat: 26.9239, lng: 75.8267 },
          proTip: 'Visit before 9:30 AM when early sunlight directly strikes the pink facade for world-class photographs.',
          completed: false
        },
        {
          id: 'act-j-2',
          timeSlot: 'Morning (11:00 - 13:30)',
          title: 'City Palace & UNESCO Jantar Mantar Observatory',
          description: 'Explore the royal residence of the Maharaja of Jaipur featuring the Peacock Gate courtyard, arms museum, and the giant sundials at Jantar Mantar.',
          location: 'Tulsi Marg, Gangori Bazaar, J.D.A. Market, Jaipur',
          category: 'Sightseeing',
          estimatedCost: '₹300 - ₹500 per person',
          estimatedPriceINR: 400,
          coordinates: { lat: 26.9258, lng: 75.8236 },
          proTip: 'Hire a government-authorized audio guide to understand how the 18th-century stone sundial calculates solar time to within 2 seconds.',
          completed: false
        },
        {
          id: 'act-j-3',
          timeSlot: 'Afternoon (14:00 - 16:30)',
          title: 'Authentic Rajasthani Thali at Laxmi Mishthan Bhandar (LMB)',
          description: 'Savor an unlimited traditional thali with Dal Baati Churma, Gatte ki Sabzi, Ker Sangri, and freshly made hot Ghevar in the historic heart of Johari Bazaar.',
          location: 'Johari Bazaar, Pink City, Jaipur',
          category: 'Dining',
          estimatedCost: '₹450 - ₹750 per person',
          estimatedPriceINR: 650,
          coordinates: { lat: 26.9200, lng: 75.8250 },
          proTip: 'LMB is over 70 years old. Order their famous Paneer Ghevar to take home as a souvenir.',
          completed: false
        },
        {
          id: 'act-j-4',
          timeSlot: 'Evening (17:30 - 20:30)',
          title: 'Sunset at Albert Hall Museum & Night Illumination',
          description: 'Marvel at Indo-Saracenic architectural beauty surrounded by flying pigeons, illuminated with thousands of golden lights after dark.',
          location: 'Ram Niwas Garden, Kailash Puri, Adarsh Nagar, Jaipur',
          category: 'Culture',
          estimatedCost: '₹100 - ₹150',
          estimatedPriceINR: 100,
          coordinates: { lat: 26.9116, lng: 75.8195 },
          proTip: 'Walk the illuminated garden pathway at night; street musicians often play traditional ravanahatha instruments nearby.',
          completed: false
        }
      ]
    },
    {
      dayNumber: 2,
      theme: 'Majestic Amber Fort & Jal Mahal Floating Palace',
      estimatedDayCostINR: 3400,
      activities: [
        {
          id: 'act-j-5',
          timeSlot: 'Morning (08:30 - 12:30)',
          title: 'Amer (Amber) Fort & Sheesh Mahal (Mirror Palace)',
          description: 'Ascend the rugged sandstone ramparts to enter the grand Diwan-e-Aam, and gaze upon thousands of imported convex Belgian mirror tiles in the Sheesh Mahal.',
          location: 'Devisinghpura, Amer, Jaipur',
          category: 'Culture',
          estimatedCost: '₹100 (Indian) / ₹550 (Foreigner) + ₹200 guide',
          estimatedPriceINR: 450,
          coordinates: { lat: 26.9855, lng: 75.8513 },
          proTip: 'The fort is vast; wear sturdy sneakers with good grip for cobbled courtyards and secret Mughal escape tunnels.',
          completed: false
        },
        {
          id: 'act-j-6',
          timeSlot: 'Afternoon (13:00 - 14:30)',
          title: 'Jal Mahal (Water Palace) Overlook & Panna Meena Stepwell',
          description: 'Photograph the floating red sandstone palace sitting in the center of Man Sagar Lake, followed by the geometrically mesmerizing 16th-century stepwell.',
          location: 'Man Sagar Lake & Amer Town, Jaipur',
          category: 'Sightseeing',
          estimatedCost: 'Free overlook & stepwell entry',
          estimatedPriceINR: 50,
          coordinates: { lat: 26.9534, lng: 75.8462 },
          proTip: 'Enjoy roasted spicy corn on the cob (Bhutta) from promenade vendors while watching migratory birds on the lake.',
          completed: false
        },
        {
          id: 'act-j-7',
          timeSlot: 'Afternoon (15:00 - 17:30)',
          title: 'Anokhi Museum of Hand Printing & Block Print Workshop',
          description: 'Watch master woodcarvers and block printers stamp intricate indigo and vegetable dye patterns on organic cotton textiles.',
          location: 'Kheri Gate, Amer, Jaipur',
          category: 'Culture',
          estimatedCost: '₹80 entry + ₹250 print your own scarf',
          estimatedPriceINR: 330,
          coordinates: { lat: 26.9890, lng: 75.8550 },
          proTip: 'You can hand-print your own tote bag or bandana to take home as a personalized memento.',
          completed: false
        },
        {
          id: 'act-j-8',
          timeSlot: 'Evening (18:30 - 21:30)',
          title: 'Nahargarh Fort Sunset & Padao Open-Air Cafe',
          description: 'Drive along the snake-like Aravalli mountain road to Padao open-air cafe on the edge of the fort cliff for a 360-degree sunset over all of Jaipur.',
          location: 'Krishna Nagar, Brahampuri, Jaipur',
          category: 'Nightlife',
          estimatedCost: '₹100 entry + ₹500 - ₹900 food/beverages',
          estimatedPriceINR: 800,
          coordinates: { lat: 26.9374, lng: 75.8155 },
          proTip: 'Reach at least 45 minutes before sunset to grab a table along the western fortress parapet.',
          completed: false
        }
      ]
    },
    {
      dayNumber: 3,
      theme: 'Jaigarh Cannon Fortress & Colorful Heritage Bazaars',
      estimatedDayCostINR: 2600,
      activities: [
        {
          id: 'act-j-9',
          timeSlot: 'Morning (09:00 - 11:30)',
          title: 'Jaigarh Fort & The World\'s Largest Cannon on Wheels (Jaivana)',
          description: 'Tour the military stronghold of the Kachwaha rulers, housing the massive 50-ton Jaivana Cannon and expansive underground water tanks.',
          location: 'Devisinghpura, Amer, Jaipur',
          category: 'Culture',
          estimatedCost: '₹70 entry ticket',
          estimatedPriceINR: 100,
          coordinates: { lat: 26.9790, lng: 75.8450 },
          proTip: 'Walk the covered walkway that connects Jaigarh Fort directly down to Amber Fort.',
          completed: false
        },
        {
          id: 'act-j-10',
          timeSlot: 'Afternoon (12:30 - 16:00)',
          title: 'Bapu Bazaar & Johari Bazaar Craft Trail',
          description: 'Wander through the famous pink corridors shopping for handcrafted Mojari camel leather shoes, bandhani dupattas, lac bangles, and blue pottery.',
          location: 'Bapu Bazaar, Biseswarji, Jaipur',
          category: 'Sightseeing',
          estimatedCost: '₹500 - ₹2,000 (Shopping budget)',
          estimatedPriceINR: 800,
          coordinates: { lat: 26.9180, lng: 75.8200 },
          proTip: 'Bargaining with a warm smile is expected. Start by offering 60-70% of the initial quote.',
          completed: false
        },
        {
          id: 'act-j-11',
          timeSlot: 'Evening (17:30 - 21:00)',
          title: 'Galtaji "Monkey Temple" & Sun Temple Valley',
          description: 'Discover the ancient Hindu pilgrimage complex built in a narrow mountain pass with sacred natural freshwater springs (kunds).',
          location: 'Galta Ji, Khania-Balaji, Jaipur',
          category: 'Culture',
          estimatedCost: 'Free admission (₹50 camera fee)',
          estimatedPriceINR: 50,
          coordinates: { lat: 26.9150, lng: 75.8600 },
          proTip: 'Keep shiny objects and food inside your backpack, as the rhesus macaque monkeys are curious.',
          completed: false
        }
      ]
    },
    {
      dayNumber: 4,
      theme: 'Royal Stepwell & Grand Chokhi Dhani Heritage Village',
      estimatedDayCostINR: 3200,
      activities: [
        {
          id: 'act-j-12',
          timeSlot: 'Morning (09:30 - 12:00)',
          title: 'Patrika Gate at Jawahar Circle Garden',
          description: 'Walk through the breathtaking 9-arch rainbow-painted gate featuring hand-painted frescoes of Rajasthan’s monuments and folk tales.',
          location: 'Jawahar Circle, Malviya Nagar, Jaipur',
          category: 'Sightseeing',
          estimatedCost: 'Free entry',
          estimatedPriceINR: 0,
          coordinates: { lat: 26.8228, lng: 75.8049 },
          proTip: 'The morning light illuminates the hand-painted pastel archways with zero shadows.',
          completed: false
        },
        {
          id: 'act-j-13',
          timeSlot: 'Afternoon (12:30 - 15:30)',
          title: 'Traditional Blue Pottery Workshop in Kot Jeweler',
          description: 'Experience Jaipur’s famous GI-tagged blue pottery crafted without clay using quartz powder, Fuller’s earth, and natural copper oxide pigments.',
          location: 'Kripal Kumbh, Bani Park, Jaipur',
          category: 'Culture',
          estimatedCost: '₹300 - ₹600 for miniature vases / tiles',
          estimatedPriceINR: 450,
          coordinates: { lat: 26.9280, lng: 75.7950 },
          proTip: 'Authentic Jaipur blue pottery does not develop crazing and makes an everlasting heirloom gift.',
          completed: false
        },
        {
          id: 'act-j-14',
          timeSlot: 'Evening (18:00 - 22:30)',
          title: 'Grand Cultural Fair & Royal Banquet at Chokhi Dhani',
          description: 'Immerse in an authentic ethnic village fair with Kalbeliya fire dancers, puppet shows, camel rides, pottery making, and a traditional sit-down Chaupal dinner feast.',
          location: '12 Miles, Tonk Road, Goner Mod Flyover, Jaipur',
          category: 'Dining',
          estimatedCost: '₹900 - ₹1,400 per person all-inclusive',
          estimatedPriceINR: 1200,
          coordinates: { lat: 26.7675, lng: 75.8340 },
          proTip: 'Come with a big appetite! The hosts shower guests with infinite ghee, warm baatis, churma, and hospitality.',
          completed: false
        }
      ]
    }
  ],
  packingCategories: [
    {
      name: 'Clothing & Footwear',
      items: [
        { id: 'p-1', text: 'Comfortable slip-on walking shoes / walking sandals', packed: true },
        { id: 'p-2', text: 'Breathable cotton kurtas / shirts & linen trousers', packed: true },
        { id: 'p-3', text: 'Cotton scarf or dupatta for head covering at shrines', packed: true },
        { id: 'p-4', text: 'Light jacket / pashmina shawl for evening fort breezes', packed: false },
        { id: 'p-5', text: 'Polarized sunglasses & sun protective hat', packed: false }
      ]
    },
    {
      name: 'Electronics & Gadgets',
      items: [
        { id: 'p-6', text: '10,000mAh Power Bank (essential for all-day UPI & photography)', packed: true },
        { id: 'p-7', text: 'Type C / USB fast chargers & cords', packed: true },
        { id: 'p-8', text: 'Downloaded offline Google Map for Jaipur region', packed: true },
        { id: 'p-9', text: 'Camera with extra memory card for vibrant architecture', packed: false }
      ]
    },
    {
      name: 'Money & Travel Documents',
      items: [
        { id: 'p-10', text: 'Government Photo ID (Aadhaar / Voter ID / Passport)', packed: true },
        { id: 'p-11', text: 'UPI apps (Google Pay, PhonePe, Paytm) active with bank balance', packed: true },
        { id: 'p-12', text: '₹2,500 in physical cash notes (₹100, ₹200, ₹500 denominations)', packed: true },
        { id: 'p-13', text: 'Hotel & cab booking reservation vouchers', packed: false }
      ]
    },
    {
      name: 'Health & Essentials',
      items: [
        { id: 'p-14', text: 'Odomos mosquito repellent cream', packed: true },
        { id: 'p-15', text: 'Sunscreen lotion (SPF 50+)', packed: true },
        { id: 'p-16', text: 'Electral / ORS rehydration sachets & water bottle', packed: true },
        { id: 'p-17', text: 'Pocket wet wipes & hand sanitizer', packed: true }
      ]
    }
  ],
  localTips: {
    etiquette: [
      'Dress respectfully when visiting sacred temples and heritage shrines (shoulders and knees covered).',
      'Always remove footwear before entering temple sanctums, historic havelis, and carpeted dining areas.',
      'UPI digital payments (PhonePe, Google Pay, Paytm) are accepted everywhere, even by small coconut and chai vendors.'
    ],
    mustTryFoods: [
      'Dal Baati Churma: Crisp wheat dough balls baked over charcoal, dipped in rich desi ghee, served with spicy lentils and sweet crushed churma.',
      'Pyaaz Kachori: Flaky, deep-fried pastry packed with fragrant spiced onion filling from Rawat Mishthan Bhandar.',
      'Ghevar: Honeycombed traditional disc-shaped Rajasthani sweet soaked in fragrant sugar syrup and topped with rabri and pistachios.',
      'Laal Maas: Traditional Rajput royal slow-cooked mutton curry infused with fiery Mathania red chilies and smoky garlic.'
    ],
    safetyTips: [
      'Use ride-hailing apps like Uber or Ola, or fix auto-rickshaw fares politely before getting in.',
      'Drink bottled mineral water or purified RO water at reputable dining spots.',
      'Emergency telephone numbers: Police 100/112, Ambulance 108, Tourist Assistance Helpline 1363.'
    ],
    usefulPhrases: [
      { phrase: 'Khamma Ghani', translation: 'Traditional Rajasthani greeting conveying royal respect and blessing' },
      { phrase: 'Yeh kitne ka hai?', translation: 'How much does this cost?' },
      { phrase: 'Bhaiya, thoda theek lagao', translation: 'Brother, please give a reasonable price (friendly bargaining)' },
      { phrase: 'Dhanyawad / Shukriya', translation: 'Thank you very much' },
      { phrase: 'Bill de dijiye', translation: 'Please bring the check / bill' }
    ]
  },
  expenses: [
    { id: 'exp-1', title: 'Heritage Haveli Hotel (Advance Booking)', amount: 7000, category: 'Accommodation', date: '2026-11-10' },
    { id: 'exp-2', title: 'Amber Fort & Hawa Mahal Composite Passes', amount: 800, category: 'Activities', date: '2026-11-10' },
    { id: 'exp-3', title: 'LMB Rajasthani Thali Lunch', amount: 1300, category: 'Dining', date: '2026-11-10' },
    { id: 'exp-4', title: 'AC Cab Day Package', amount: 1600, category: 'Transportation', date: '2026-11-11' }
  ],
  customNotes: 'Sunset booked at Padao Nahargarh for 18:00. Remember to try Rawat Pyaaz Kachori near the station.',
  createdAt: Date.now() - 86400000
};
