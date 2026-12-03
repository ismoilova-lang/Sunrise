import {ReactNode, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import NetInfo, {NetInfoState} from '@react-native-community/netinfo';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {buildNamedAccount, randomId, validateName} from './auth';
import {ChatHub} from './hub';
import {
  loadAccount,
  loadMessages,
  loadSession,
  loadThreads,
  saveAccount,
  saveMessages,
  saveSession,
  saveThreads,
} from './store';
import {Account, ChatMessage, Peer, Thread, WifiLink} from './types';

const AVATAR_COLORS = ['#E07A5F', '#7D9A78', '#5C7C99', '#C48B9F', '#8E7CC3', '#D4A017'];

type Screen = 'join' | 'chats' | 'search' | 'dialog' | 'profile';

function readWifi(state: NetInfoState): WifiLink {
  if (state.type !== 'wifi' || !state.isConnected) {
    return {connected: false, ssid: null, ipAddress: null, subnet: null};
  }
  const ssid = state.details.ssid && state.details.ssid !== '<unknown ssid>' ? state.details.ssid : null;
  return {connected: true, ssid, ipAddress: state.details.ipAddress, subnet: state.details.subnet};
}

function clock(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
  }
  return date.toLocaleDateString('ru-RU', {day: 'numeric', month: 'short'});
}

function colorFor(label: string): string {
  let hash = 0;
  for (let index = 0; index < label.length; index += 1) {
    hash = (hash + label.charCodeAt(index) * (index + 1)) % AVATAR_COLORS.length;
  }
  return AVATAR_COLORS[hash];
}

function asThread(thread: Thread): Thread {
  return {
    peerId: thread.peerId,
    name: thread.name || 'Собеседник',
    about: thread.about || '',
    host: thread.host || 'server',
    port: thread.port || 47830,
    pinned: Boolean(thread.pinned),
  };
}

export function ChatApp() {
  const insets = useSafeAreaInsets();
  const lan = useRef(new ChatHub()).current;
  const [booting, setBooting] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [authed, setAuthed] = useState(false);
  const [screen, setScreen] = useState<Screen>('join');
  const [wifi, setWifi] = useState<WifiLink>({connected: false, ssid: null, ipAddress: null, subnet: null});
  const [serverUp, setServerUp] = useState(false);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [chatQuery, setChatQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [formError, setFormError] = useState('');
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const outbox = useRef<{peerId: string; name: string; host: string; port: number; message: ChatMessage}[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [savedAccount, session, savedThreads, savedMessages] = await Promise.all([
        loadAccount(),
        loadSession(),
        loadThreads(),
        loadMessages(),
      ]);
      if (!alive) {
        return;
      }
      setAccount(savedAccount);
      setName(savedAccount?.name ?? '');
      setAbout(savedAccount?.about ?? '');
      setThreads(savedThreads.map(asThread));
      setMessages(savedMessages);
      setAuthed(Boolean(savedAccount && session));
      setScreen(savedAccount && session ? 'chats' : 'join');
      setBooting(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const apply = (state: NetInfoState) => setWifi(readWifi(state));
    const unsubscribe = NetInfo.addEventListener(apply);
    NetInfo.fetch().then(apply);
    return unsubscribe;
  }, []);

  const rememberThread = useCallback((thread: Thread, pin?: boolean) => {
    setThreads(current => {
      const previous = current.find(item => item.peerId === thread.peerId);
      const nextThread = asThread({
        ...previous,
        ...thread,
        name: thread.name || previous?.name || 'Собеседник',
        about: thread.about || previous?.about || '',
        host: thread.host || previous?.host || 'server',
        port: thread.port || previous?.port || 47830,
        pinned: pin ?? previous?.pinned ?? thread.pinned,
      });
      const next = [nextThread, ...current.filter(item => item.peerId !== thread.peerId)];
      saveThreads(next);
      return next;
    });
  }, []);

  const rememberMessage = useCallback((message: ChatMessage) => {
    setMessages(current => {
      if (current.some(item => item.id === message.id)) {
        return current;
      }
      const next = [...current, message];
      saveMessages(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!authed || !account || !wifi.connected) {
      lan.stop();
      setPeers([]);
      setServerUp(false);
      return undefined;
    }
    lan.setRoute(wifi.ipAddress, wifi.subnet);
    lan.setHandlers(
      setPeers,
      incoming => {
        rememberMessage({
          id: incoming.msgId,
          peerId: incoming.fromId,
          fromMe: false,
          text: incoming.text,
          ts: incoming.ts,
        });
        rememberThread({
          peerId: incoming.fromId,
          name: incoming.fromName,
          about: '',
          host: 'server',
          port: 47830,
          pinned: false,
        });
      },
      setServerUp,
    );
    lan.start({id: account.id, name: account.name, about: account.about});
    return () => lan.stop();
  }, [account, authed, lan, rememberMessage, rememberThread, wifi.connected, wifi.ipAddress, wifi.subnet]);

  useEffect(() => {
    setThreads(current => {
      let changed = false;
      const next = current.map(thread => {
        const peer = peers.find(item => item.id === thread.peerId);
        if (!peer || (peer.name === thread.name && peer.about === thread.about)) {
          return thread;
        }
        changed = true;
        return {...thread, name: peer.name, about: peer.about};
      });
      if (changed) {
        saveThreads(next);
      }
      return changed ? next : current;
    });
  }, [peers]);

  const peersRef = useRef(peers);
  peersRef.current = peers;

  const deliver = useCallback(
    (item: {peerId: string; name: string; host: string; port: number; message: ChatMessage}) => {
      const live = peersRef.current.find(peer => peer.id === item.peerId);
      const host = live?.host || item.host;
      const port = live?.port || item.port;
      if (!host || !account) {
        outbox.current.push(item);
        return;
      }
      lan
        .send(
          {
            id: item.peerId,
            name: live?.name ?? item.name,
            about: live?.about ?? '',
            host,
            port,
            lastSeen: Date.now(),
          },
          {
            msgId: item.message.id,
            fromId: account.id,
            fromName: account.name,
            text: item.message.text,
            ts: item.message.ts,
          },
        )
        .catch(() => {
          outbox.current.push(item);
        });
    },
    [account, lan],
  );

  useEffect(() => {
    if (!wifi.connected || !serverUp) {
      return undefined;
    }
    const flush = () => {
      if (outbox.current.length === 0) {
        return;
      }
      const pending = outbox.current;
      outbox.current = [];
      pending.forEach(deliver);
    };
    flush();
    const timer = setInterval(flush, 3000);
    return () => clearInterval(timer);
  }, [deliver, peers, serverUp, wifi.connected]);

  const activeThread = threads.find(item => item.peerId === activeId) ?? null;
  const activePeer = peers.find(item => item.id === activeId) ?? null;
  const dialogMessages = messages.filter(item => item.peerId === activeId);
  const visiblePeers = peers.filter(peer => peer.name.toLowerCase().includes(query.trim().toLowerCase()));
  const profilePeer = profileId && profileId !== 'me' ? peers.find(item => item.id === profileId) ?? null : null;
  const profileThread = profileId && profileId !== 'me' ? threads.find(item => item.peerId === profileId) ?? null : null;

  const rows = useMemo(() => {
    const needle = chatQuery.trim().toLowerCase();
    return threads
      .map(thread => {
        const history = messages.filter(item => item.peerId === thread.peerId);
        const last = history[history.length - 1];
        const peer = peers.find(item => item.id === thread.peerId);
        return {thread, last, online: Boolean(peer)};
      })
      .filter(item => {
        if (!needle) {
          return true;
        }
        return (
          item.thread.name.toLowerCase().includes(needle) ||
          (item.last?.text.toLowerCase().includes(needle) ?? false)
        );
      })
      .sort((left, right) => {
        if (left.thread.pinned !== right.thread.pinned) {
          return left.thread.pinned ? -1 : 1;
        }
        return (right.last?.ts ?? 0) - (left.last?.ts ?? 0);
      });
  }, [chatQuery, messages, peers, threads]);

  const pinnedRows = rows.filter(item => item.thread.pinned);
  const otherRows = rows.filter(item => !item.thread.pinned);

  const register = async () => {
    const problem = validateName(name);
    if (problem) {
      setFormError(problem);
      return;
    }
    const created = buildNamedAccount(name, account?.id, account?.about ?? '');
    await saveAccount(created);
    await saveSession(true);
    setAccount(created);
    setName(created.name);
    setAuthed(true);
    setFormError('');
    setScreen('chats');
  };

  const saveProfile = async () => {
    if (!account) {
      return;
    }
    const problem = validateName(name);
    if (problem) {
      setFormError(problem);
      return;
    }
    const next = buildNamedAccount(name, account.id, about);
    await saveAccount(next);
    setAccount(next);
    setName(next.name);
    setAbout(next.about);
    lan.updateProfile(next.name, next.about);
    setFormError('');
    setScreen('chats');
  };

  const logout = async () => {
    await saveSession(false);
    setAuthed(false);
    setName(account?.name ?? '');
    setAbout(account?.about ?? '');
    setFormError('');
    setScreen('join');
  };

  const openPeer = (peer: Peer) => {
    rememberThread({
      peerId: peer.id,
      name: peer.name,
      about: peer.about,
      host: peer.host,
      port: peer.port,
      pinned: threads.find(item => item.peerId === peer.id)?.pinned ?? false,
    });
    setActiveId(peer.id);
    setDraft('');
    setScreen('dialog');
  };

  const send = () => {
    const text = draft.trim();
    if (!text || !account || !activeThread) {
      return;
    }
    const message: ChatMessage = {
      id: randomId(8),
      peerId: activeThread.peerId,
      fromMe: true,
      text,
      ts: Date.now(),
    };
    rememberMessage(message);
    rememberThread({...activeThread, name: activePeer?.name ?? activeThread.name, about: activePeer?.about ?? activeThread.about});
    setDraft('');
    deliver({
      peerId: activeThread.peerId,
      name: activePeer?.name ?? activeThread.name,
      host: activePeer?.host ?? activeThread.host,
      port: activePeer?.port ?? activeThread.port,
      message,
    });
  };

  const togglePin = (thread: Thread) => {
    rememberThread(thread, !thread.pinned);
  };

  const removeThread = (peerId: string) => {
    setThreads(current => {
      const next = current.filter(item => item.peerId !== peerId);
      saveThreads(next);
      return next;
    });
    setMessages(current => {
      const next = current.filter(item => item.peerId !== peerId);
      saveMessages(next);
      return next;
    });
    setScreen('chats');
  };

  if (booting) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color="#7D9A78" size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      {screen === 'join' ? (
        <JoinScreen
          top={insets.top}
          bottom={insets.bottom}
          name={name}
          error={formError}
          onChangeName={value => {
            setName(value);
            if (formError) {
              setFormError('');
            }
          }}
          onSubmit={register}
        />
      ) : null}
      {screen === 'chats' && account ? (
        <Sheet top={insets.top} bottom={insets.bottom}>
          <View style={styles.listHead}>
            <View>
              <Text style={styles.kicker}>Все чаты</Text>
              <Text style={styles.title}>
                Чаты <Text style={styles.count}>({threads.length})</Text>
              </Text>
            </View>
            <View style={styles.headActions}>
              <RoundButton label="＋" onPress={() => setScreen('search')} />
              <Pressable
                onPress={() => {
                  setName(account.name);
                  setAbout(account.about);
                  setFormError('');
                  setProfileId('me');
                  setScreen('profile');
                }}>
                <Avatar label={account.name} size={42} />
              </Pressable>
            </View>
          </View>
          <TextInput
            value={chatQuery}
            onChangeText={setChatQuery}
            placeholder="Поиск"
            placeholderTextColor="#A3A3A3"
            style={styles.search}
          />
          {!wifi.connected || !serverUp ? (
            <Text style={styles.linkNote}>
              {wifi.connected
                ? 'Нет связи с сервером. Компьютер должен быть включён, в той же сети и без VPN.'
                : 'Подключитесь к домашней Wi‑Fi.'}
            </Text>
          ) : null}
          <FlatList
            data={[...pinnedRows, ...otherRows]}
            keyExtractor={item => item.thread.peerId}
            contentContainerStyle={rows.length === 0 ? styles.emptyList : styles.listPad}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>Пока пусто</Text>
                <Text style={styles.emptyText}>Нажмите «＋», чтобы найти людей на этом сервере.</Text>
              </View>
            }
            renderItem={({item, index}) => (
              <View>
                {index === 0 && pinnedRows.length > 0 ? <Text style={styles.section}>Закреплённые</Text> : null}
                {index === pinnedRows.length ? <Text style={styles.section}>Все сообщения</Text> : null}
                <Pressable
                  style={styles.row}
                  onPress={() => {
                    setActiveId(item.thread.peerId);
                    setDraft('');
                    setScreen('dialog');
                  }}>
                  <Avatar label={item.thread.name} online={item.online} />
                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {item.thread.name}
                      </Text>
                      <Text style={styles.rowTime}>{item.last ? clock(item.last.ts) : ''}</Text>
                    </View>
                    <Text style={styles.rowPreview} numberOfLines={1}>
                      {item.last ? item.last.text : item.thread.about || 'Нет сообщений'}
                    </Text>
                  </View>
                </Pressable>
              </View>
            )}
          />
        </Sheet>
      ) : null}
      {screen === 'search' ? (
        <Sheet top={insets.top} bottom={insets.bottom}>
          <View style={styles.dialogBar}>
            <Pressable onPress={() => setScreen('chats')} hitSlop={10}>
              <Text style={styles.back}>‹</Text>
            </Pressable>
            <Text style={styles.barTitle}>Люди рядом</Text>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Поиск"
            placeholderTextColor="#A3A3A3"
            style={styles.search}
          />
          <FlatList
            data={visiblePeers}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listPad}
            ListEmptyComponent={<Text style={styles.emptyText}>На сервере пока никого нет. Откройте чат на втором телефоне.</Text>}
            renderItem={({item}) => (
              <Pressable style={styles.row} onPress={() => openPeer(item)}>
                <Avatar label={item.name} online />
                <View style={styles.rowBody}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowPreview}>{item.about || 'в сети'}</Text>
                </View>
              </Pressable>
            )}
          />
        </Sheet>
      ) : null}
      {screen === 'dialog' && activeThread ? (
        <Sheet top={insets.top} bottom={0}>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.dialogBar}>
              <Pressable onPress={() => setScreen('chats')} hitSlop={10}>
                <Text style={styles.back}>‹</Text>
              </Pressable>
              <Pressable
                style={styles.dialogPerson}
                onPress={() => {
                  setProfileId(activeThread.peerId);
                  setScreen('profile');
                }}>
                <Avatar label={activeThread.name} size={40} online={Boolean(activePeer)} />
                <View style={styles.flex}>
                  <Text style={styles.barTitle}>{activePeer?.name ?? activeThread.name}</Text>
                  <Text style={styles.barSub}>{activePeer ? 'в сети' : 'не в сети'}</Text>
                </View>
              </Pressable>
            </View>
            <FlatList
              style={styles.thread}
              inverted
              data={[...dialogMessages].reverse()}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.threadContent}
              renderItem={({item}) => (
                <View style={[styles.bubble, item.fromMe ? styles.bubbleOut : styles.bubbleIn]}>
                  <Text style={styles.bubbleText}>{item.text}</Text>
                  <Text style={styles.bubbleTime}>{clock(item.ts)}</Text>
                </View>
              )}
            />
            <View style={[styles.composer, {paddingBottom: Math.max(insets.bottom, 10)}]}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Сообщение"
                placeholderTextColor="#A3A3A3"
                style={styles.composerInput}
                multiline
              />
              <Pressable style={[styles.send, !draft.trim() && styles.sendOff]} onPress={send} disabled={!draft.trim()}>
                <Text style={styles.sendText}>➤</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Sheet>
      ) : null}
      {screen === 'profile' && account ? (
        <Sheet top={insets.top} bottom={insets.bottom}>
          <ScrollView contentContainerStyle={styles.profile} keyboardShouldPersistTaps="handled">
            <Pressable onPress={() => setScreen(profileId === 'me' ? 'chats' : 'dialog')} hitSlop={10}>
              <Text style={styles.back}>‹ Назад</Text>
            </Pressable>
            <View style={styles.profileHero}>
              <Avatar label={profileId === 'me' ? name || account.name : profilePeer?.name ?? profileThread?.name ?? 'S'} size={96} online={profileId === 'me' ? serverUp : Boolean(profilePeer)} />
              {profileId === 'me' ? (
                <>
                  <Text style={styles.profileHint}>Ваш профиль</Text>
                  <TextInput value={name} onChangeText={setName} placeholder="Имя" placeholderTextColor="#A3A3A3" style={styles.profileInput} />
                  <TextInput
                    value={about}
                    onChangeText={setAbout}
                    placeholder="О себе"
                    placeholderTextColor="#A3A3A3"
                    style={styles.profileInput}
                  />
                  {formError ? <Text style={styles.formError}>{formError}</Text> : null}
                  <Pressable style={styles.primary} onPress={saveProfile}>
                    <Text style={styles.primaryText}>Сохранить</Text>
                  </Pressable>
                  <Pressable onPress={logout}>
                    <Text style={styles.danger}>Выйти</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.profileName}>{profilePeer?.name ?? profileThread?.name}</Text>
                  <Text style={styles.barSub}>{profilePeer ? 'в сети' : 'не в сети'}</Text>
                  <Text style={styles.aboutText}>{profilePeer?.about || profileThread?.about || 'Без описания'}</Text>
                  {profileThread ? (
                    <Pressable style={styles.secondary} onPress={() => togglePin(profileThread)}>
                      <Text style={styles.secondaryText}>{profileThread.pinned ? 'Открепить чат' : 'Закрепить чат'}</Text>
                    </Pressable>
                  ) : null}
                  <Pressable style={styles.primary} onPress={() => setScreen('dialog')}>
                    <Text style={styles.primaryText}>Написать</Text>
                  </Pressable>
                  {profileThread ? (
                    <Pressable onPress={() => removeThread(profileThread.peerId)}>
                      <Text style={styles.danger}>Удалить чат</Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          </ScrollView>
        </Sheet>
      ) : null}
    </View>
  );
}

function Sheet({top, bottom, children}: {top: number; bottom: number; children: ReactNode}) {
  return <View style={[styles.sheet, {marginTop: top + 10, marginBottom: Math.max(bottom, 10)}]}>{children}</View>;
}

function JoinScreen({
  top,
  bottom,
  name,
  error,
  onChangeName,
  onSubmit,
}: {
  top: number;
  bottom: number;
  name: string;
  error: string;
  onChangeName: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <View style={[styles.join, {paddingTop: top + 36, paddingBottom: bottom + 20}]}>
      <View style={styles.mark}>
        <Text style={styles.markText}>S</Text>
      </View>
      <Text style={styles.joinTitle}>Sunrise</Text>
      <Text style={styles.joinText}>Домашний чат через сервер на вашем компьютере.</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Как вас зовут?</Text>
        <TextInput value={name} onChangeText={onChangeName} placeholder="Имя" placeholderTextColor="#A3A3A3" style={styles.nameInput} />
        {error ? <Text style={styles.formError}>{error}</Text> : null}
        <Pressable style={styles.primary} onPress={onSubmit}>
          <Text style={styles.primaryText}>Войти в чаты</Text>
        </Pressable>
      </View>
    </View>
  );
}

function RoundButton({label, onPress}: {label: string; onPress: () => void}) {
  return (
    <Pressable style={styles.round} onPress={onPress}>
      <Text style={styles.roundText}>{label}</Text>
    </Pressable>
  );
}

function Avatar({label, size = 52, online = false}: {label: string; size?: number; online?: boolean}) {
  return (
    <View style={[styles.avatar, {width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(label)}]}>
      <Text style={[styles.avatarLetter, {fontSize: size * 0.36}]}>{label.trim().slice(0, 1).toUpperCase()}</Text>
      {online ? <View style={styles.online} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#D7E3D0'},
  flex: {flex: 1},
  boot: {flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D7E3D0'},
  sheet: {flex: 1, marginHorizontal: 10, backgroundColor: '#FFFFFF', borderRadius: 28, overflow: 'hidden'},
  join: {flex: 1, paddingHorizontal: 22},
  mark: {width: 64, height: 64, borderRadius: 20, backgroundColor: '#1F1F1F', alignItems: 'center', justifyContent: 'center'},
  markText: {color: '#FFFFFF', fontSize: 30, fontWeight: '800'},
  joinTitle: {marginTop: 16, color: '#1F1F1F', fontSize: 34, fontWeight: '800'},
  joinText: {marginTop: 6, color: '#5E6B58', fontSize: 16, lineHeight: 22},
  card: {marginTop: 22, backgroundColor: '#FFFFFF', borderRadius: 28, padding: 18},
  cardTitle: {color: '#1F1F1F', fontSize: 22, fontWeight: '800'},
  nameInput: {
    marginTop: 14,
    backgroundColor: '#F4F6F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E4EADF',
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: '#1F1F1F',
    fontSize: 17,
  },
  formError: {color: '#C44B4B', marginTop: 8},
  primary: {marginTop: 14, backgroundColor: '#1F1F1F', borderRadius: 16, alignItems: 'center', paddingVertical: 14},
  primaryText: {color: '#FFFFFF', fontSize: 16, fontWeight: '700'},
  listHead: {paddingHorizontal: 18, paddingTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  kicker: {color: '#8E8E8E', fontSize: 12, fontWeight: '700', letterSpacing: 0.4},
  title: {color: '#1F1F1F', fontSize: 30, fontWeight: '800'},
  count: {color: '#7D9A78'},
  headActions: {flexDirection: 'row', alignItems: 'center', gap: 8},
  round: {width: 42, height: 42, borderRadius: 21, backgroundColor: '#F4F6F2', alignItems: 'center', justifyContent: 'center'},
  roundText: {color: '#1F1F1F', fontSize: 22},
  search: {
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: '#F4F6F2',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#1F1F1F',
    fontSize: 16,
  },
  linkNote: {marginHorizontal: 18, marginBottom: 8, color: '#8A5A12', lineHeight: 18},
  section: {marginLeft: 18, marginTop: 8, marginBottom: 4, color: '#8E8E8E', fontSize: 12, fontWeight: '700'},
  listPad: {paddingBottom: 16},
  row: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12},
  rowBody: {flex: 1},
  rowTop: {flexDirection: 'row', justifyContent: 'space-between', gap: 8},
  rowName: {flex: 1, color: '#1F1F1F', fontSize: 16, fontWeight: '700'},
  rowTime: {color: '#A3A3A3', fontSize: 12},
  rowPreview: {color: '#8E8E8E', marginTop: 2, fontSize: 14},
  emptyList: {flexGrow: 1, justifyContent: 'center'},
  empty: {paddingHorizontal: 28},
  emptyTitle: {color: '#1F1F1F', fontSize: 20, fontWeight: '800', textAlign: 'center'},
  emptyText: {color: '#8E8E8E', textAlign: 'center', marginTop: 8, lineHeight: 20, paddingHorizontal: 24},
  dialogBar: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10},
  dialogPerson: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10},
  back: {color: '#1F1F1F', fontSize: 28, fontWeight: '500', paddingHorizontal: 4},
  barTitle: {color: '#1F1F1F', fontSize: 18, fontWeight: '800'},
  barSub: {color: '#7D9A78', fontSize: 13, marginTop: 1},
  thread: {flex: 1, backgroundColor: '#F7F8F5'},
  threadContent: {padding: 12},
  bubble: {maxWidth: '80%', borderRadius: 18, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, marginBottom: 8},
  bubbleIn: {alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EEE4'},
  bubbleOut: {alignSelf: 'flex-end', backgroundColor: '#E7F3E4'},
  bubbleText: {color: '#1F1F1F', fontSize: 16, lineHeight: 21},
  bubbleTime: {color: '#8E8E8E', fontSize: 11, alignSelf: 'flex-end', marginTop: 2},
  composer: {flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, backgroundColor: '#FFFFFF'},
  composerInput: {
    flex: 1,
    maxHeight: 120,
    backgroundColor: '#F4F6F2',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#1F1F1F',
    fontSize: 16,
  },
  send: {width: 46, height: 46, borderRadius: 16, backgroundColor: '#1F1F1F', alignItems: 'center', justifyContent: 'center'},
  sendOff: {backgroundColor: '#C9C9C9'},
  sendText: {color: '#FFFFFF', fontSize: 18},
  avatar: {alignItems: 'center', justifyContent: 'center'},
  avatarLetter: {color: '#FFFFFF', fontWeight: '800'},
  online: {position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: '#3DDC84', borderWidth: 2, borderColor: '#FFFFFF'},
  profile: {padding: 18, paddingBottom: 32},
  profileHero: {alignItems: 'center', marginTop: 18},
  profileHint: {marginTop: 12, color: '#8E8E8E'},
  profileName: {marginTop: 12, color: '#1F1F1F', fontSize: 26, fontWeight: '800'},
  profileInput: {
    alignSelf: 'stretch',
    marginTop: 12,
    backgroundColor: '#F4F6F2',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: '#1F1F1F',
    fontSize: 16,
  },
  aboutText: {marginTop: 12, color: '#5C5C5C', fontSize: 16, textAlign: 'center', lineHeight: 22},
  secondary: {alignSelf: 'stretch', marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: '#E4EADF', alignItems: 'center', paddingVertical: 14},
  secondaryText: {color: '#1F1F1F', fontWeight: '700'},
  danger: {marginTop: 18, color: '#C44B4B', fontWeight: '700'},
});
