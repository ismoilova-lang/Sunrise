export type City = {
  name: string;
  country: string;
  admin1: string;
  latitude: number;
  longitude: number;
};

export type WeatherKind =
  | 'sun'
  | 'moon'
  | 'partly'
  | 'cloud'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export type CurrentWeather = {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  precipitation: number;
  code: number;
  isDay: boolean;
};

export type HourPoint = {
  time: string;
  temperature: number;
  code: number;
  precipitationProbability: number;
};

export type DayPoint = {
  date: string;
  code: number;
  temperatureMax: number;
  temperatureMin: number;
  precipitationProbability: number;
  sunrise: string;
  sunset: string;
  uvIndex: number;
};
''
export type Forecast = {
  current: CurrentWeather;
  hourly: HourPoint[];
  daily: DayPoint[];
};
