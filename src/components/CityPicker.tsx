import {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {searchCities} from '../api';
import {cityKey, citySubtitle, PRESET_CITIES} from '../cities';
import {NoticeKind, RequestNotice} from '../errors';
import {City} from '../types';

type Props = {
  visible: boolean;
  selected: City;
  recent: City[];
  onClose: () => void;
  onSelect: (city: City) => void;
  onRequestError: (kind: NoticeKind) => void;
};

export function CityPicker({
  visible,
  selected,
  recent,
  onClose,
  onSelect,
  onRequestError,
}: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<City[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) {
      return;
    }
    setQuery('');
    setResults([]);
    setError('');
  }, [visible]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      setError('');
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      searchCities(trimmed)
        .then(cities => {
          if (!cancelled) {
            setResults(cities);
            setError('');
          }
        })
        .catch((cause: unknown) => {
          if (!cancelled) {
            if (cause instanceof RequestNotice) {
              onRequestError(cause.kind);
              setError('');
              return;
            }
            setResults([]);
            setError('Не удалось выполнить поиск');
          }
        })
        .finally(() => {
          if (!cancelled) {
            setSearching(false);
          }
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [onRequestError, query]);

  const showingSearch = query.trim().length >= 2;
  const data = showingSearch ? results : recent.length > 0 ? recent : PRESET_CITIES;
  const title = showingSearch ? 'Результаты' : recent.length > 0 ? 'Недавние' : 'Города';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Город</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>Закрыть</Text>
          </Pressable>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Найти город"
          placeholderTextColor="#8B97A8"
          style={styles.input}
          autoCorrect={false}
          autoCapitalize="words"
        />
        <Text style={styles.section}>{title}</Text>
        {searching ? <ActivityIndicator color="#111111" style={styles.spinner} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {showingSearch && !searching && !error && results.length === 0 ? (
          <Text style={styles.error}>Город не найден</Text>
        ) : null}
        <FlatList
          data={data}
          keyExtractor={city => cityKey(city)}
          keyboardShouldPersistTaps="handled"
          renderItem={({item}) => {
            const active = cityKey(item) === cityKey(selected);
            return (
              <Pressable
                style={[styles.row, active && styles.rowActive]}
                onPress={() => onSelect(item)}>
                <View>
                  <Text style={styles.city}>{item.name}</Text>
                  <Text style={styles.meta}>{citySubtitle(item)}</Text>
                </View>
                {active ? <Text style={styles.mark}>выбран</Text> : null}
              </Pressable>
            );
          }}
          ListFooterComponent={
            !showingSearch && recent.length > 0 ? (
              <View>
                <Text style={styles.section}>Все города</Text>
                {PRESET_CITIES.map(item => (
                  <Pressable
                    key={cityKey(item)}
                    style={styles.row}
                    onPress={() => onSelect(item)}>
                    <View>
                      <Text style={styles.city}>{item.name}</Text>
                      <Text style={styles.meta}>{citySubtitle(item)}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : undefined
          }
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F7FB',
    paddingTop: 18,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#142033',
    fontSize: 28,
    fontWeight: '700',
  },
  close: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#142033',
  },
  section: {
    marginTop: 18,
    marginBottom: 8,
    color: '#5C6B80',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  spinner: {
    marginVertical: 8,
  },
  error: {
    color: '#8A4B4B',
    marginBottom: 8,
  },
  row: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowActive: {
    borderWidth: 1.5,
    borderColor: '#111111',
  },
  city: {
    color: '#142033',
    fontSize: 17,
    fontWeight: '600',
  },
  meta: {
    color: '#5C6B80',
    marginTop: 2,
  },
  mark: {
    color: '#111111',
    fontWeight: '700',
  },
});
