import {WeatherKind} from '../types';
import cloud from './cloud.json';
import fog from './fog.json';
import moon from './moon.json';
import partly from './partly.json';
import rain from './rain.json';
import snow from './snow.json';
import storm from './storm.json';
import sun from './sun.json';

export const WEATHER_ANIMATIONS: Record<WeatherKind, object> = {
  sun,
  moon,
  partly,
  cloud,
  fog,
  rain,
  snow,
  storm,
};
