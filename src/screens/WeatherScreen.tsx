import {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {fetchForecast} from '../api';
import {citySubtitle, DEFAULT_CITY} from '../cities';
import {CityPicker} from '../components/CityPicker';
import {NoticeCard} from '../components/NoticeCard';
import {WeatherGlyph} from '../components/WeatherGlyph';
import {NoticeKind, noticeCopy, RequestNotice} from '../errors';
import {
  loadCachedForecast,
  loadCity,
  loadRecent,
  saveCachedForecast,
  saveCity,
} from '../storage';
import {City, Forecast} from '../types';
import {
  clockLabel,
  comfortAdvice,
  compass,
  dayLabel,
  formatTemperature,
  isDayAt,
  weatherDescription,
  weatherKind,
} from '../weather';

export function WeatherScreen() {
  const insets = useSafeAreaInsets();
  const [city, setCity] = useState<City>(DEFAULT_CITY);
  const [recent, setRecent] = useState<City[]>([]);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<NoticeKind | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const load = useCallback(async (nextCity: City, asRefresh: boolean) => {
    if (asRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const nextForecast = await fetchForecast(nextCity);
      setForecast(nextForecast);
      setError('');
      setNotice(null);
      await saveCachedForecast(nextCity, nextForecast);
    } catch (cause) {
      if (cause instanceof RequestNotice) {
        setNotice(cause.kind);
        setError('');
      } else {
        setError(cause instanceof Error ? cause.message : 'Не удалось загрузить погоду');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [savedCity, savedRecent] = await Promise.all([loadCity(), loadRecent()]);
      if (cancelled) {
        return;
      }
      setCity(savedCity);
      setRecent(savedRecent);
      const cached = await loadCachedForecast(savedCity);
      if (!cancelled && cached) {
        setForecast(cached);
        setLoading(false);
      }
      if (!cancelled) {
        await load(savedCity, false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    const statusBar = StatusBar as typeof StatusBar & {
      setBackgroundColor?: (color: string) => void;
    };
    statusBar.setBackgroundColor?.('#F2F4F7');
  }, []);

  const onSelectCity = async (nextCity: City) => {
    setPickerOpen(false);
    setCity(nextCity);
    await saveCity(nextCity);
    setRecent(await loadRecent());
    const cached = await loadCachedForecast(nextCity);
    setForecast(cached);
    await load(nextCity, false);
  };

  const kind = forecast ? weatherKind(forecast.current.code, forecast.current.isDay) : 'cloud';
  const advice = forecast ? comfortAdvice(forecast.current) : null;
  const today = forecast?.daily[0];
  const dialog = notice ? noticeCopy(notice) : null;

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28},
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(city, true)}
            tintColor="#111111"
          />
        }>
        <Text style={styles.brand}>Погода</Text>
        <Pressable style={styles.cityPress} onPress={() => setPickerOpen(true)}>
          <Text style={styles.city}>{city.name}</Text>
          <Text style={styles.chevron}>▾</Text>
        </Pressable>
        <Text style={styles.subtitle}>{citySubtitle(city)}</Text>

        {loading && !forecast ? (
          <ActivityIndicator color="#111111" style={styles.loader} size="large" />
        ) : null}

        {forecast ? (
          <>
            <View style={styles.card}>
              <View style={styles.hero}>
                <View style={styles.heroText}>
                  <Text style={styles.temperature}>
                    {formatTemperature(forecast.current.temperature)}
                  </Text>
                  <Text style={styles.description}>
                    {weatherDescription(forecast.current.code, forecast.current.isDay)}
                  </Text>
                  <Text style={styles.feels}>
                    Ощущается как {formatTemperature(forecast.current.apparentTemperature)}
                  </Text>
                </View>
                <WeatherGlyph kind={kind} size={116} />
              </View>
              {today ? (
                <Text style={styles.range}>
                  {formatTemperature(today.temperatureMin)} … {formatTemperature(today.temperatureMax)}
                  {'   '}
                  осадки {today.precipitationProbability}%
                </Text>
              ) : null}
            </View>

            {advice ? (
              <View style={styles.hint}>
                <Text style={styles.hintTitle}>{advice.label}</Text>
                <Text style={styles.hintBody}>{advice.hint}</Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <View style={styles.facts}>
                <Fact label="Влажность" value={`${forecast.current.humidity}%`} />
                <Fact
                  label="Ветер"
                  value={`${Math.round(forecast.current.windSpeed)} м/с, ${compass(forecast.current.windDirection)}`}
                />
                <Fact label="УФ-индекс" value={today ? String(Math.round(today.uvIndex)) : '—'} />
                <Fact label="Восход" value={today ? clockLabel(today.sunrise) : '—'} />
                <Fact label="Закат" value={today ? clockLabel(today.sunset) : '—'} />
                <Fact
                  label="Осадки"
                  value={today ? `${today.precipitationProbability}%` : '—'}
                />
              </View>
            </View>

            <Text style={styles.section}>Почасовой прогноз</Text>
            <View style={styles.card}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {forecast.hourly.map(hour => (
                  <View key={hour.time} style={styles.hour}>
                    <Text style={styles.hourTime}>{clockLabel(hour.time)}</Text>
                    <WeatherGlyph
                      kind={weatherKind(hour.code, isDayAt(hour.time, forecast.daily))}
                      size={48}
                    />
                    <Text style={styles.hourTemp}>{formatTemperature(hour.temperature)}</Text>
                    <Text style={styles.hourPop}>{hour.precipitationProbability}%</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            <Text style={styles.section}>Прогноз на 3 дня</Text>
            <View style={styles.card}>
              {forecast.daily.map((day, index) => (
                <View
                  key={day.date}
                  style={[styles.day, index > 0 && styles.dayBorder]}>
                  <View style={styles.dayNameBlock}>
                    <Text style={styles.dayName}>{dayLabel(day.date, index)}</Text>
                    <Text style={styles.dayDesc}>{weatherDescription(day.code, true)}</Text>
                  </View>
                  <WeatherGlyph kind={weatherKind(day.code, true)} size={46} />
                  <Text style={styles.dayPop}>{day.precipitationProbability}%</Text>
                  <Text style={styles.dayMax}>{formatTemperature(day.temperatureMax)}</Text>
                  <Text style={styles.dayMin}>{formatTemperature(day.temperatureMin)}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.updated}>
              Обновлено в {clockLabel(forecast.current.time)} · Open-Meteo
            </Text>
          </>
        ) : null}

        {error ? <Text style={styles.plainError}>{error}</Text> : null}
      </ScrollView>

      <CityPicker
        visible={pickerOpen}
        selected={city}
        recent={recent}
        onClose={() => setPickerOpen(false)}
        onSelect={onSelectCity}
        onRequestError={setNotice}
      />
      <NoticeCard
        visible={dialog !== null}
        title={dialog?.title ?? ''}
        body={dialog?.body ?? ''}
        onRetry={() => load(city, false)}
        onClose={() => setNotice(null)}
      />
    </View>
  );
}

function Fact({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F2F4F7',
  },
  content: {
    paddingHorizontal: 16,
  },
  brand: {
    color: '#8A9199',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  cityPress: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  city: {
    color: '#111111',
    fontSize: 34,
    fontWeight: '700',
  },
  chevron: {
    color: '#111111',
    fontSize: 18,
    marginLeft: 8,
    marginTop: 6,
  },
  subtitle: {
    color: '#8A9199',
    fontSize: 15,
    marginTop: 2,
    marginBottom: 14,
  },
  loader: {
    marginTop: 48,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroText: {
    flex: 1,
    paddingRight: 8,
  },
  temperature: {
    color: '#111111',
    fontSize: 64,
    fontWeight: '600',
    lineHeight: 68,
  },
  description: {
    color: '#111111',
    fontSize: 18,
    marginTop: 2,
  },
  feels: {
    color: '#6B7280',
    fontSize: 15,
    marginTop: 6,
  },
  range: {
    color: '#6B7280',
    marginTop: 12,
    fontSize: 14,
  },
  hint: {
    backgroundColor: '#E8F2FF',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  hintTitle: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '700',
  },
  hintBody: {
    color: '#3D4A5C',
    marginTop: 4,
    fontSize: 15,
    lineHeight: 21,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fact: {
    width: '33.33%',
    paddingVertical: 8,
    paddingRight: 8,
  },
  factLabel: {
    color: '#8A9199',
    fontSize: 12,
  },
  factValue: {
    color: '#111111',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 3,
  },
  section: {
    color: '#111111',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 10,
  },
  hour: {
    width: 72,
    alignItems: 'center',
    marginRight: 6,
  },
  hourTime: {
    color: '#6B7280',
    fontSize: 13,
  },
  hourTemp: {
    color: '#111111',
    fontWeight: '700',
    fontSize: 16,
  },
  hourPop: {
    color: '#4C8DFF',
    fontSize: 12,
    marginTop: 2,
  },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  dayBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E8EC',
  },
  dayNameBlock: {
    flex: 1,
  },
  dayName: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '600',
  },
  dayDesc: {
    color: '#8A9199',
    fontSize: 13,
    marginTop: 2,
  },
  dayPop: {
    color: '#4C8DFF',
    width: 42,
    textAlign: 'right',
    fontSize: 13,
  },
  dayMax: {
    color: '#111111',
    fontWeight: '700',
    width: 42,
    textAlign: 'right',
    fontSize: 16,
  },
  dayMin: {
    color: '#8A9199',
    width: 42,
    textAlign: 'right',
    fontSize: 16,
  },
  updated: {
    color: '#8A9199',
    textAlign: 'center',
    marginTop: 6,
    fontSize: 12,
  },
  plainError: {
    color: '#9B3B3B',
    marginTop: 8,
    fontSize: 15,
  },
});
