import {City} from './types';

export const DEFAULT_CITY: City = {
  name: 'Москва',
  country: 'Россия',
  admin1: 'Москва',
  latitude: 55.7558,
  longitude: 37.6173,
};

export const PRESET_CITIES: City[] = [
  DEFAULT_CITY,
  {
    name: 'Санкт-Петербург',
    country: 'Россия',
    admin1: 'Санкт-Петербург',
    latitude: 59.9386,
    longitude: 30.3141,
  },
  {
    name: 'Казань',
    country: 'Россия',
    admin1: 'Татарстан',
    latitude: 55.7887,
    longitude: 49.1221,
  },
  {
    name: 'Екатеринбург',
    country: 'Россия',
    admin1: 'Свердловская область',
    latitude: 56.8389,
    longitude: 60.6057,
  },
  {
    name: 'Новосибирск',
    country: 'Россия',
    admin1: 'Новосибирская область',
    latitude: 55.0415,
    longitude: 82.9346,
  },
  {
    name: 'Сочи',
    country: 'Россия',
    admin1: 'Краснодарский край',
    latitude: 43.6028,
    longitude: 39.7342,
  },
  {
    name: 'Владивосток',
    country: 'Россия',
    admin1: 'Приморский край',
    latitude: 43.1155,
    longitude: 131.8855,
  },
  {
    name: 'Калининград',
    country: 'Россия',
    admin1: 'Калининградская область',
    latitude: 54.7104,
    longitude: 20.4522,
  },
];

export function cityKey(city: City): string {
  return `${city.latitude.toFixed(3)}:${city.longitude.toFixed(3)}`;
}

export function citySubtitle(city: City): string {
  return [city.admin1, city.country].filter(Boolean).join(', ');
}
