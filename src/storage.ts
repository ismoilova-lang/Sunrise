import AsyncStorage from '@react-native-async-storage/async-storage';
import {cityKey, DEFAULT_CITY} from './cities';
import {City, Forecast} from './types';

const CITY_KEY = '@sunrise/selected-city';
const RECENT_KEY = '@sunrise/recent-cities';
const CACHE_KEY = '@sunrise/forecast-cache';

function isCity(value: unknown): value is City {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const city = value as City;
  return (
    typeof city.name === 'string' &&
    typeof city.country === 'string' &&
    typeof city.admin1 === 'string' &&
    typeof city.latitude === 'number' &&
    typeof city.longitude === 'number'
  );
}

export async function loadCity(): Promise<City> {
  try {
    const raw = await AsyncStorage.getItem(CITY_KEY);
    if (!raw) {
      return DEFAULT_CITY;
    }
    const parsed: unknown = JSON.parse(raw);
    return isCity(parsed) ? parsed : DEFAULT_CITY;
  } catch {
    return DEFAULT_CITY;
  }
}

export async function saveCity(city: City): Promise<void> {
  await AsyncStorage.setItem(CITY_KEY, JSON.stringify(city));
  const recent = await loadRecent();
  const next = [city, ...recent.filter(item => cityKey(item) !== cityKey(city))].slice(0, 6);
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

export async function loadRecent(): Promise<City[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isCity) : [];
  } catch {
    return [];
  }
}

export async function loadCachedForecast(city: City): Promise<Forecast | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const cache = parsed as {key?: unknown; forecast?: Forecast};
    if (cache.key !== cityKey(city) || !cache.forecast?.current) {
      return null;
    }
    return cache.forecast;
  } catch {
    return null;
  }
}

export async function saveCachedForecast(city: City, forecast: Forecast): Promise<void> {
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({key: cityKey(city), forecast}));
}
