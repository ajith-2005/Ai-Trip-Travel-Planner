import { CityPreset } from '../types';

export const CITIES_DATABASE: CityPreset[] = [
  // Indian Metros & Tech Hubs
  {
    name: 'Mumbai',
    stateOrCountry: 'Maharashtra, India',
    category: 'Metros',
    coordinates: { lat: 18.9220, lng: 72.8347 },
    popularFor: 'Gateway of India, Marine Drive, Bollywood & street food',
    suggestedDays: 3,
    avgDailyBudgetINR: 4500
  },
  {
    name: 'Delhi NCR',
    stateOrCountry: 'Delhi, India',
    category: 'Metros',
    coordinates: { lat: 28.6139, lng: 77.2090 },
    popularFor: 'Red Fort, Qutub Minar, India Gate & Chandni Chowk delicacies',
    suggestedDays: 3,
    avgDailyBudgetINR: 3800
  },
  {
    name: 'Bengaluru',
    stateOrCountry: 'Karnataka, India',
    category: 'Metros',
    coordinates: { lat: 12.9716, lng: 77.5946 },
    popularFor: 'Lalbagh Botanical Garden, Cubbon Park, microbreweries & palaces',
    suggestedDays: 3,
    avgDailyBudgetINR: 3500
  },
  {
    name: 'Hyderabad',
    stateOrCountry: 'Telangana, India',
    category: 'Metros',
    coordinates: { lat: 17.3850, lng: 78.4867 },
    popularFor: 'Charminar, Golconda Fort, Authentic Biryani & Ramoji Film City',
    suggestedDays: 3,
    avgDailyBudgetINR: 3200
  },
  {
    name: 'Chennai',
    stateOrCountry: 'Tamil Nadu, India',
    category: 'Metros',
    coordinates: { lat: 13.0827, lng: 80.2707 },
    popularFor: 'Marina Beach, Kapaleeshwarar Temple, Carnatic music & filter coffee',
    suggestedDays: 2,
    avgDailyBudgetINR: 3000
  },
  {
    name: 'Kolkata',
    stateOrCountry: 'West Bengal, India',
    category: 'Metros',
    coordinates: { lat: 22.5726, lng: 88.3639 },
    popularFor: 'Victoria Memorial, Howrah Bridge, colonial architecture & sweets',
    suggestedDays: 3,
    avgDailyBudgetINR: 2800
  },
  {
    name: 'Pune',
    stateOrCountry: 'Maharashtra, India',
    category: 'Metros',
    coordinates: { lat: 18.5204, lng: 73.8567 },
    popularFor: 'Shaniwar Wada, Sinhagad Fort, Aga Khan Palace & lively cafes',
    suggestedDays: 2,
    avgDailyBudgetINR: 3000
  },
  {
    name: 'Ahmedabad',
    stateOrCountry: 'Gujarat, India',
    category: 'Metros',
    coordinates: { lat: 23.0225, lng: 72.5714 },
    popularFor: 'Sabarmati Ashram, Adalaj Stepwell, UNESCO Heritage Old City & street cuisine',
    suggestedDays: 2,
    avgDailyBudgetINR: 2800
  },

  // Heritage & Royal Cities
  {
    name: 'Jaipur',
    stateOrCountry: 'Rajasthan, India',
    category: 'Heritage',
    coordinates: { lat: 26.9124, lng: 75.7873 },
    popularFor: 'Amber Fort, Hawa Mahal, City Palace & Johari Bazaar',
    suggestedDays: 3,
    avgDailyBudgetINR: 3500
  },
  {
    name: 'Udaipur',
    stateOrCountry: 'Rajasthan, India',
    category: 'Heritage',
    coordinates: { lat: 24.5854, lng: 73.7125 },
    popularFor: 'Lake Pichola, City Palace, Jagmandir & romantic sunset boat rides',
    suggestedDays: 3,
    avgDailyBudgetINR: 4200
  },
  {
    name: 'Agra',
    stateOrCountry: 'Uttar Pradesh, India',
    category: 'Heritage',
    coordinates: { lat: 27.1767, lng: 78.0081 },
    popularFor: 'Taj Mahal, Agra Fort, Fatehpur Sikri & Petha sweet stalls',
    suggestedDays: 2,
    avgDailyBudgetINR: 3200
  },
  {
    name: 'Varanasi',
    stateOrCountry: 'Uttar Pradesh, India',
    category: 'Heritage',
    coordinates: { lat: 25.3176, lng: 82.9739 },
    popularFor: 'Ganga Aarti at Dashashwamedh Ghat, Kashi Vishwanath & boat rides',
    suggestedDays: 3,
    avgDailyBudgetINR: 2500
  },
  {
    name: 'Hampi',
    stateOrCountry: 'Karnataka, India',
    category: 'Heritage',
    coordinates: { lat: 15.3350, lng: 76.4600 },
    popularFor: 'Vijayanagara Empire ruins, Virupaksha Temple & boulder landscapes',
    suggestedDays: 3,
    avgDailyBudgetINR: 2400
  },
  {
    name: 'Amritsar',
    stateOrCountry: 'Punjab, India',
    category: 'Heritage',
    coordinates: { lat: 31.6200, lng: 74.8765 },
    popularFor: 'Golden Temple, Wagah Border parade, Jallianwala Bagh & Amritsari Kulcha',
    suggestedDays: 2,
    avgDailyBudgetINR: 2800
  },
  {
    name: 'Mysore (Mysuru)',
    stateOrCountry: 'Karnataka, India',
    category: 'Heritage',
    coordinates: { lat: 12.2958, lng: 76.6394 },
    popularFor: 'Illuminated Mysore Palace, Chamundi Hills & Mysore Pak sweets',
    suggestedDays: 2,
    avgDailyBudgetINR: 2800
  },
  {
    name: 'Jodhpur',
    stateOrCountry: 'Rajasthan, India',
    category: 'Heritage',
    coordinates: { lat: 26.2389, lng: 73.0243 },
    popularFor: 'Mehrangarh Fort, Blue City alleys, Jaswant Thada & Umaid Bhawan',
    suggestedDays: 2,
    avgDailyBudgetINR: 3200
  },

  // Hill Stations & Scenic Nature
  {
    name: 'Munnar & Kerala Backwaters',
    stateOrCountry: 'Kerala, India',
    category: 'Hill Stations',
    coordinates: { lat: 10.0889, lng: 77.0595 },
    popularFor: 'Emerald tea plantations, misty peaks, Eravikulam & houseboat cruises',
    suggestedDays: 4,
    avgDailyBudgetINR: 4000
  },
  {
    name: 'Manali & Rohtang Pass',
    stateOrCountry: 'Himachal Pradesh, India',
    category: 'Hill Stations',
    coordinates: { lat: 32.2396, lng: 77.1887 },
    popularFor: 'Solang Valley adventures, Atal Tunnel, Old Manali cafes & snow vistas',
    suggestedDays: 4,
    avgDailyBudgetINR: 3800
  },
  {
    name: 'Shimla',
    stateOrCountry: 'Himachal Pradesh, India',
    category: 'Hill Stations',
    coordinates: { lat: 31.1048, lng: 77.1734 },
    popularFor: 'Mall Road, Jakhoo Temple, toy train ride & pine forest walks',
    suggestedDays: 3,
    avgDailyBudgetINR: 3500
  },
  {
    name: 'Leh Ladakh',
    stateOrCountry: 'Ladakh, India',
    category: 'Hill Stations',
    coordinates: { lat: 34.1526, lng: 77.5771 },
    popularFor: 'Pangong Tso lake, Khardung La, Nubra Valley & Buddhist monasteries',
    suggestedDays: 5,
    avgDailyBudgetINR: 5500
  },
  {
    name: 'Ooty & Coonoor',
    stateOrCountry: 'Tamil Nadu, India',
    category: 'Hill Stations',
    coordinates: { lat: 11.4102, lng: 76.6950 },
    popularFor: 'Nilgiri Mountain Railway, Botanical Gardens, Doddabetta Peak & tea estates',
    suggestedDays: 3,
    avgDailyBudgetINR: 3200
  },
  {
    name: 'Darjeeling',
    stateOrCountry: 'West Bengal, India',
    category: 'Hill Stations',
    coordinates: { lat: 27.0410, lng: 88.2663 },
    popularFor: 'Tiger Hill sunrise over Kanchenjunga, Himalayan Toy Train & tea estates',
    suggestedDays: 3,
    avgDailyBudgetINR: 3400
  },
  {
    name: 'Rishikesh',
    stateOrCountry: 'Uttarakhand, India',
    category: 'Hill Stations',
    coordinates: { lat: 30.0869, lng: 78.2676 },
    popularFor: 'White water river rafting, Ganga Aarti at Triveni Ghat & yoga retreats',
    suggestedDays: 3,
    avgDailyBudgetINR: 2600
  },
  {
    name: 'Coorg (Kodagu)',
    stateOrCountry: 'Karnataka, India',
    category: 'Hill Stations',
    coordinates: { lat: 12.3375, lng: 75.8069 },
    popularFor: 'Coffee plantations, Abbey Falls, Raja Seat & Tibetan Golden Temple',
    suggestedDays: 3,
    avgDailyBudgetINR: 3600
  },
  {
    name: 'Srinagar & Kashmir Valley',
    stateOrCountry: 'Jammu & Kashmir, India',
    category: 'Hill Stations',
    coordinates: { lat: 34.0837, lng: 74.7973 },
    popularFor: 'Dal Lake Shikara rides, Gulmarg Gondola, Pahalgam valleys & Mughal gardens',
    suggestedDays: 5,
    avgDailyBudgetINR: 4800
  },

  // Coastal & Beaches
  {
    name: 'Goa (North & South)',
    stateOrCountry: 'Goa, India',
    category: 'Beaches',
    coordinates: { lat: 15.2993, lng: 74.1240 },
    popularFor: 'Calangute, Palolem, Dudhsagar Falls, Portuguese churches & beach shacks',
    suggestedDays: 4,
    avgDailyBudgetINR: 4200
  },
  {
    name: 'Andaman & Nicobar (Havelock / Swaraj Dweep)',
    stateOrCountry: 'Andaman and Nicobar Islands, India',
    category: 'Beaches',
    coordinates: { lat: 11.9761, lng: 92.9876 },
    popularFor: 'Radhanagar Beach, scuba diving, coral reefs & Cellular Jail',
    suggestedDays: 5,
    avgDailyBudgetINR: 6000
  },
  {
    name: 'Pondicherry (Puducherry)',
    stateOrCountry: 'Puducherry, India',
    category: 'Beaches',
    coordinates: { lat: 11.9416, lng: 79.8083 },
    popularFor: 'French Quarter, Promenade Beach, Auroville & seaside cafes',
    suggestedDays: 3,
    avgDailyBudgetINR: 3200
  },
  {
    name: 'Gokarna',
    stateOrCountry: 'Karnataka, India',
    category: 'Beaches',
    coordinates: { lat: 14.5479, lng: 74.3188 },
    popularFor: 'Om Beach, Kudle Beach trekking, Mahabaleshwar Temple & chill vibes',
    suggestedDays: 3,
    avgDailyBudgetINR: 2200
  },
  {
    name: 'Alleppey (Alappuzha)',
    stateOrCountry: 'Kerala, India',
    category: 'Beaches',
    coordinates: { lat: 9.4981, lng: 76.3388 },
    popularFor: 'Overnight luxury houseboat cruise, backwater canals & Marari Beach',
    suggestedDays: 2,
    avgDailyBudgetINR: 4500
  },

  // Spiritual Hubs
  {
    name: 'Tirupati',
    stateOrCountry: 'Andhra Pradesh, India',
    category: 'Spiritual',
    coordinates: { lat: 13.6288, lng: 79.4192 },
    popularFor: 'Sri Venkateswara Temple on Tirumala Hills & sacred waterfalls',
    suggestedDays: 2,
    avgDailyBudgetINR: 2500
  },
  {
    name: 'Puri',
    stateOrCountry: 'Odisha, India',
    category: 'Spiritual',
    coordinates: { lat: 19.8135, lng: 85.8312 },
    popularFor: 'Jagannath Temple, Golden Beach & Konark Sun Temple day excursion',
    suggestedDays: 2,
    avgDailyBudgetINR: 2600
  },
  {
    name: 'Madurai',
    stateOrCountry: 'Tamil Nadu, India',
    category: 'Spiritual',
    coordinates: { lat: 9.9252, lng: 78.1198 },
    popularFor: 'Meenakshi Amman Temple gopurams, Thirumalai Nayakkar Palace & street food',
    suggestedDays: 2,
    avgDailyBudgetINR: 2400
  },
  {
    name: 'Ayodhya',
    stateOrCountry: 'Uttar Pradesh, India',
    category: 'Spiritual',
    coordinates: { lat: 26.7922, lng: 82.1998 },
    popularFor: 'Ram Mandir, Saryu River Ghats & Hanuman Garhi',
    suggestedDays: 2,
    avgDailyBudgetINR: 2200
  },

  // Popular International Gateways
  {
    name: 'Dubai',
    stateOrCountry: 'United Arab Emirates',
    category: 'International',
    coordinates: { lat: 25.2048, lng: 55.2708 },
    popularFor: 'Burj Khalifa, Desert Safari, Dubai Mall & Marina skyline',
    suggestedDays: 4,
    avgDailyBudgetINR: 12000
  },
  {
    name: 'Singapore',
    stateOrCountry: 'Singapore',
    category: 'International',
    coordinates: { lat: 1.3521, lng: 103.8198 },
    popularFor: 'Marina Bay Sands, Gardens by the Bay & Sentosa Island',
    suggestedDays: 4,
    avgDailyBudgetINR: 14000
  },
  {
    name: 'Bangkok',
    stateOrCountry: 'Thailand',
    category: 'International',
    coordinates: { lat: 13.7563, lng: 100.5018 },
    popularFor: 'Grand Palace, Wat Pho, floating markets & world-class street food',
    suggestedDays: 4,
    avgDailyBudgetINR: 6000
  },
  {
    name: 'Bali',
    stateOrCountry: 'Indonesia',
    category: 'International',
    coordinates: { lat: -8.4095, lng: 115.1889 },
    popularFor: 'Ubud rice terraces, cliffside Uluwatu Temple & beach clubs',
    suggestedDays: 5,
    avgDailyBudgetINR: 7000
  },
  {
    name: 'Maldives',
    stateOrCountry: 'Maldives',
    category: 'International',
    coordinates: { lat: 3.2028, lng: 73.2207 },
    popularFor: 'Overwater bungalows, turquoise lagoons & manta ray snorkeling',
    suggestedDays: 4,
    avgDailyBudgetINR: 22000
  }
];

export const CITY_CATEGORIES = [
  'All Cities',
  'Metros',
  'Heritage',
  'Hill Stations',
  'Beaches',
  'Spiritual',
  'International'
] as const;
