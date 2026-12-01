import {asOffline, RequestNotice} from './errors';
import {City, DayPoint, Forecast, HourPoint} from './types';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function numberAt(values: unknown, index: number): number | null {
  if (!Array.isArray(values) || typeof values[index] !== 'number') {
    return null;
  }
  return values[index];
}

function stringAt(values: unknown, index: number): string | null {
  if (!Array.isArray(values) || typeof values[index] !== 'string') {
    return null;
  }
  return values[index];
}

function parseForecast(payload: unknown): Forecast | null {
  if (!isRecord(payload) || !isRecord(payload.current) || !isRecord(payload.hourly) || !isRecord(payload.daily)) {
    return null;
  }

  const current = payload.current;
  if (
    typeof current.time !== 'string' ||
    typeof current.temperature_2m !== 'number' ||
    typeof current.apparent_temperature !== 'number' ||
    typeof current.relative_humidity_2m !== 'number' ||
    typeof current.wind_speed_10m !== 'number' ||
    typeof current.wind_direction_10m !== 'number' ||
    typeof current.precipitation !== 'number' ||
    typeof current.weather_code !== 'number' ||
    typeof current.is_day !== 'number'
  ) {
    return null;
  }

  const hourlyTimes = payload.hourly.time;
  if (!Array.isArray(hourlyTimes)) {
    return null;
  }

  const currentStamp = Date.parse(current.time);
  let start = hourlyTimes.findIndex(
    time => typeof time === 'string' && Date.parse(time) >= currentStamp - 30 * 60 * 1000,
  );
  if (start < 0) {
    start = 0;
  }

  const hourly: HourPoint[] = [];
  for (let index = start; index < start + 8 && index < hourlyTimes.length; index += 1) {
    const time = stringAt(hourlyTimes, index);
    const temperature = numberAt(payload.hourly.temperature_2m, index);
    const code = numberAt(payload.hourly.weather_code, index);
    const precipitationProbability = numberAt(payload.hourly.precipitation_probability, index);
    if (time === null || temperature === null || code === null || precipitationProbability === null) {
      return null;
    }
    hourly.push({time, temperature, code, precipitationProbability});
  }

  const dailyDates = payload.daily.time;
  if (!Array.isArray(dailyDates)) {
    return null;
  }

  const daily: DayPoint[] = [];
  const count = Math.min(3, dailyDates.length);
  for (let index = 0; index < count; index += 1) {
    const date = stringAt(dailyDates, index);
    const code = numberAt(payload.daily.weather_code, index);
    const temperatureMax = numberAt(payload.daily.temperature_2m_max, index);
    const temperatureMin = numberAt(payload.daily.temperature_2m_min, index);
    const precipitationProbability = numberAt(payload.daily.precipitation_probability_max, index);
    const sunrise = stringAt(payload.daily.sunrise, index);
    const sunset = stringAt(payload.daily.sunset, index);
    const uvIndex = numberAt(payload.daily.uv_index_max, index);
    if (
      date === null ||
      code === null ||
      temperatureMax === null ||
      temperatureMin === null ||
      precipitationProbability === null ||
      sunrise === null ||
      sunset === null ||
      uvIndex === null
    ) {
      return null;
    }
    daily.push({
      date,
      code,
      temperatureMax,
      temperatureMin,
      precipitationProbability,
      sunrise,
      sunset,
      uvIndex,
    });
  }

  if (hourly.length === 0 || daily.length === 0) {
    return null;
  }

  return {
    current: {
      time: current.time,
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m,
      windDirection: current.wind_direction_10m,
      precipitation: current.precipitation,
      code: current.weather_code,
      isDay: current.is_day === 1,
    },
    hourly,
    daily,
  };
}

export async function fetchForecast(city: City): Promise<Forecast> {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,is_day,precipitation',
    hourly: 'temperature_2m,weather_code,precipitation_probability',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
    forecast_days: '3',
    timezone: 'auto',
    wind_speed_unit: 'ms',
  });

  let response: Response;
  try {
    response = await fetch(`${FORECAST_URL}?${params.toString()}`);
  } catch (error) {
    throw asOffline(error);
  }
  if (response.status === 503) {
    throw new RequestNotice('server');
  }
  if (!response.ok) {
    throw new Error(`Прогноз недоступен (${response.status})`);
  }
  const forecast = parseForecast(await response.json());
  if (!forecast) {
    throw new Error('Сервис вернул неожиданный JSON');
  }
  return forecast;
}

export async function searchCities(query: string): Promise<City[]> {
  const params = new URLSearchParams({
    name: query,
    count: '8',
    language: 'ru',
    format: 'json',
  });
  let response: Response;
  try {
    response = await fetch(`${GEOCODING_URL}?${params.toString()}`);
  } catch (error) {
    throw asOffline(error);
  }
  if (response.status === 503) {
    throw new RequestNotice('server');
  }
  if (!response.ok) {
    throw new Error(`Поиск недоступен (${response.status})`);
  }
  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.results)) {
    return [];
  }

  return payload.results.flatMap(item => {
    if (
      !isRecord(item) ||
      typeof item.name !== 'string' ||
      typeof item.latitude !== 'number' ||
      typeof item.longitude !== 'number'
    ) {
      return [];
    }
    return [
      {
        name: item.name,
        country: typeof item.country === 'string' ? item.country : '',
        admin1: typeof item.admin1 === 'string' ? item.admin1 : '',
        latitude: item.latitude,
        longitude: item.longitude,
      },
    ];
  });
}
