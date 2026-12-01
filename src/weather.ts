import {CurrentWeather, DayPoint, WeatherKind} from './types';

const DESCRIPTIONS: Record<number, string> = {
  0: 'Ясно',
  1: 'Преимущественно ясно',
  2: 'Переменная облачность',
  3: 'Пасмурно',
  45: 'Туман',
  48: 'Изморозь',
  51: 'Слабая морось',
  53: 'Морось',
  55: 'Сильная морось',
  56: 'Ледяная морось',
  57: 'Сильная ледяная морось',
  61: 'Небольшой дождь',
  63: 'Дождь',
  65: 'Сильный дождь',
  66: 'Ледяной дождь',
  67: 'Сильный ледяной дождь',
  71: 'Небольшой снег',
  73: 'Снег',
  75: 'Сильный снег',
  77: 'Снежные зёрна',
  80: 'Небольшой ливень',
  81: 'Ливень',
  82: 'Сильный ливень',
  85: 'Снегопад',
  86: 'Сильный снегопад',
  95: 'Гроза',
  96: 'Гроза с градом',
  99: 'Сильная гроза с градом',
};

export function weatherKind(code: number, isDay: boolean): WeatherKind {
  if (code === 0 || code === 1) {
    return isDay ? 'sun' : 'moon';
  }
  if (code === 2) {
    return isDay ? 'partly' : 'cloud';
  }
  if (code === 3) {
    return 'cloud';
  }
  if (code === 45 || code === 48) {
    return 'fog';
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return 'snow';
  }
  if (code >= 95) {
    return 'storm';
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return 'rain';
  }
  return 'cloud';
}

export function weatherDescription(code: number, isDay: boolean): string {
  if (code === 0 && !isDay) {
    return 'Ясная ночь';
  }
  return DESCRIPTIONS[code] ?? 'Без описания';
}

export function compass(degrees: number): string {
  const directions = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  const index = Math.round(degrees / 45) % 8;
  return directions[(index + 8) % 8];
}

export function formatTemperature(value: number): string {
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : ''}${rounded}°`;
}

export function clockLabel(iso: string): string {
  return iso.slice(11, 16);
}

export function isDayAt(time: string, days: DayPoint[]): boolean {
  const date = time.slice(0, 10);
  const day = days.find(item => item.date === date) ?? days[0];
  if (!day) {
    return true;
  }
  const clock = clockLabel(time);
  return clock >= clockLabel(day.sunrise) && clock < clockLabel(day.sunset);
}

export function dayLabel(isoDate: string, index: number): string {
  if (index === 0) {
    return 'Сегодня';
  }
  if (index === 1) {
    return 'Завтра';
  }
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function comfortAdvice(current: CurrentWeather): {
  label: string;
  hint: string;
} {
  const feels = current.apparentTemperature;
  const wet =
    current.precipitation > 0.2 ||
    weatherKind(current.code, current.isDay) === 'rain' ||
    weatherKind(current.code, current.isDay) === 'snow' ||
    weatherKind(current.code, current.isDay) === 'storm';

  if (current.code >= 95) {
    return {label: 'Гроза', hint: 'Лучше переждать в помещении и закрыть окна'};
  }
  if (weatherKind(current.code, current.isDay) === 'snow' || feels <= -10) {
    return {
      label: feels <= -10 ? 'Мороз' : 'Снег',
      hint: 'Тёплая куртка, шапка и нескользкая обувь',
    };
  }
  if (wet && feels < 12) {
    return {label: 'Сыро и прохладно', hint: 'Зонт, куртка и непромокаемая обувь'};
  }
  if (wet) {
    return {label: 'Дождливо', hint: 'Возьмите зонт'};
  }
  if (current.windSpeed >= 10) {
    return {label: 'Ветрено', hint: 'Плотная ветровка не будет лишней'};
  }
  if (feels >= 28) {
    return {label: 'Жарко', hint: 'Пейте воду и оставайтесь в тени'};
  }
  if (feels <= 0) {
    return {label: 'Холодно', hint: 'Тёплая куртка и закрытая обувь'};
  }
  if (feels <= 12) {
    return {label: 'Прохладно', hint: 'Лёгкая куртка или свитер'};
  }
  if (feels <= 22) {
    return {label: 'Комфортно', hint: 'Хорошая погода для прогулки'};
  }
  return {label: 'Тепло', hint: 'Лёгкая одежда'};
}

export const SCENE: Record<WeatherKind, {background: string; card: string}> = {
  sun: {background: '#1C6CAD', card: 'rgba(255,255,255,0.16)'},
  partly: {background: '#2F7EA8', card: 'rgba(255,255,255,0.16)'},
  moon: {background: '#141B33', card: 'rgba(255,255,255,0.12)'},
  cloud: {background: '#4C6274', card: 'rgba(255,255,255,0.14)'},
  fog: {background: '#5A6A78', card: 'rgba(255,255,255,0.14)'},
  rain: {background: '#2E4C66', card: 'rgba(255,255,255,0.14)'},
  snow: {background: '#5E7C9A', card: 'rgba(255,255,255,0.16)'},
  storm: {background: '#262C44', card: 'rgba(255,255,255,0.12)'},
};
