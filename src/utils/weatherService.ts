import { DayWeatherForecast, Coordinates } from '../types';

// Map WMO weather code to condition & icon
function parseWeatherCode(code: number): { condition: string; icon: 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'wind'; advice: string } {
  if (code === 0) {
    return { condition: 'Clear Sunny Sky', icon: 'sun', advice: 'Bright & sunny; carry sunglasses, sunscreen SPF 50+, and stay hydrated.' };
  } else if (code === 1 || code === 2) {
    return { condition: 'Mainly Sunny & Pleasant', icon: 'cloud-sun', advice: 'Great outdoor exploration weather; light cotton clothes recommended.' };
  } else if (code === 3) {
    return { condition: 'Partly Cloudy', icon: 'cloud', advice: 'Mild sun with cloud cover; ideal for walking tours and monument visits.' };
  } else if (code >= 45 && code <= 48) {
    return { condition: 'Morning Mist / Fog', icon: 'cloud', advice: 'Misty morning; carry a light jacket for early fort/temple walks.' };
  } else if (code >= 51 && code <= 67) {
    return { condition: 'Passing Showers / Rain', icon: 'rain', advice: 'Carry a compact umbrella or rain jacket; plan indoor museums if needed.' };
  } else if (code >= 80 && code <= 82) {
    return { condition: 'Rain Showers', icon: 'rain', advice: 'Expect intermittent rains; wear water-resistant footwear.' };
  } else if (code >= 95) {
    return { condition: 'Thunderstorm', icon: 'rain', advice: 'Afternoon thunder showers; take shelter during heavy downpours.' };
  }
  return { condition: 'Pleasant & Fair', icon: 'cloud-sun', advice: 'Comfortable weather for sightseeing and city exploration.' };
}

// Generate fallback weather when offline
export function generateFallbackWeather(destination: string, centerCoord?: Coordinates): DayWeatherForecast[] {
  const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const today = new Date();

  // Climate profiles by destination keyword
  const destLower = destination.toLowerCase();
  let baseHigh = 29;
  let baseLow = 17;
  let generalCondition = 'Pleasant & Sunny';

  if (destLower.includes('manali') || destLower.includes('shimla') || destLower.includes('leh') || destLower.includes('ladakh') || destLower.includes('kashmir')) {
    baseHigh = 16;
    baseLow = 4;
    generalCondition = 'Crisp Mountain Breeze';
  } else if (destLower.includes('goa') || destLower.includes('kerala') || destLower.includes('mumbai') || destLower.includes('chennai') || destLower.includes('andaman')) {
    baseHigh = 32;
    baseLow = 24;
    generalCondition = 'Warm Coastal Breeze';
  } else if (destLower.includes('jaipur') || destLower.includes('rajasthan') || destLower.includes('udaipur') || destLower.includes('delhi')) {
    baseHigh = 30;
    baseLow = 16;
    generalCondition = 'Sunny with Cool Evenings';
  }

  const forecasts: DayWeatherForecast[] = [];

  for (let i = 0; i < 5; i++) {
    const forecastDate = new Date(today);
    forecastDate.setDate(today.getDate() + i);

    const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : daysOfWeek[forecastDate.getDay()];
    const dateFormatted = forecastDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });

    const maxTemp = baseHigh + (i % 2 === 0 ? 1 : -1);
    const minTemp = baseLow + (i % 2 === 0 ? -1 : 1);

    const isMidweekCloud = i === 2;
    const cond = isMidweekCloud ? 'Partly Cloudy' : generalCondition;
    const iconType = isMidweekCloud ? 'cloud-sun' : 'sun';

    forecasts.push({
      dayName: `${dayName} (${dateFormatted})`,
      dateStr: forecastDate.toISOString().split('T')[0],
      tempMaxC: maxTemp,
      tempMinC: minTemp,
      condition: cond,
      icon: iconType,
      humidity: 42 + (i * 3),
      precipitationChance: i === 2 ? 20 : 5,
      uvIndex: 'Moderate (6)',
      clothingAdvice: baseHigh > 25
        ? 'Light cottons & sunglasses for daytime; comfortable walking shoes.'
        : 'Layered fleece / jacket & warm socks for mountain chill.'
    });
  }

  return forecasts;
}

// Fetch 5-Day Weather from Open-Meteo (Free, No Auth required)
export async function fetch5DayWeather(
  destination: string,
  coordinates?: Coordinates
): Promise<DayWeatherForecast[]> {
  const lat = coordinates?.lat || 26.9124; // Default Jaipur
  const lng = coordinates?.lng || 75.7873;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=auto`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Weather API returned error status');
    }

    const data = await response.json();
    if (!data.daily || !data.daily.time || data.daily.time.length === 0) {
      return generateFallbackWeather(destination, coordinates);
    }

    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const forecasts: DayWeatherForecast[] = [];
    const count = Math.min(5, data.daily.time.length);

    for (let i = 0; i < count; i++) {
      const dateStr = data.daily.time[i];
      const parsedDate = new Date(dateStr);
      const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : daysOfWeek[parsedDate.getDay()];
      const dateFormatted = parsedDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });

      const wCode = data.daily.weathercode?.[i] || 0;
      const { condition, icon, advice } = parseWeatherCode(wCode);
      const maxT = Math.round(data.daily.temperature_2m_max?.[i] ?? 28);
      const minT = Math.round(data.daily.temperature_2m_min?.[i] ?? 18);
      const precip = Math.round(data.daily.precipitation_probability_max?.[i] ?? 5);
      const uv = data.daily.uv_index_max?.[i] ? `UV ${Math.round(data.daily.uv_index_max[i])}` : 'Moderate';

      forecasts.push({
        dayName: `${dayName} (${dateFormatted})`,
        dateStr: dateStr,
        tempMaxC: maxT,
        tempMinC: minT,
        condition,
        weatherCode: wCode,
        icon,
        humidity: Math.max(35, 60 - i * 3),
        precipitationChance: precip,
        uvIndex: uv,
        clothingAdvice: advice
      });
    }

    return forecasts;
  } catch (err) {
    console.warn('Live weather fetch failed, utilizing destination-tailored forecast:', err);
    return generateFallbackWeather(destination, coordinates);
  }
}
