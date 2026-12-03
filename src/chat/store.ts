import AsyncStorage from '@react-native-async-storage/async-storage';
import {Account, ChatMessage, Thread} from './types';

const ACCOUNT_KEY = '@sunrise/chat-account';
const SESSION_KEY = '@sunrise/chat-session';
const THREADS_KEY = '@sunrise/chat-threads';
const MESSAGES_KEY = '@sunrise/chat-messages';

function isAccount(value: unknown): value is Account {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const account = value as Account;
  return typeof account.id === 'string' && typeof account.name === 'string' && account.name.trim().length > 0;
}

function withAbout(account: Account): Account {
  return {...account, about: typeof account.about === 'string' ? account.about : ''};
}

export async function loadAccount(): Promise<Account | null> {
  const raw = await AsyncStorage.getItem(ACCOUNT_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isAccount(parsed) ? withAbout(parsed) : null;
  } catch {
    return null;
  }
}

export async function saveAccount(account: Account): Promise<void> {
  await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}

export async function loadSession(): Promise<boolean> {
  return (await AsyncStorage.getItem(SESSION_KEY)) === '1';
}

export async function saveSession(active: boolean): Promise<void> {
  if (active) {
    await AsyncStorage.setItem(SESSION_KEY, '1');
    return;
  }
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function loadThreads(): Promise<Thread[]> {
  return readList<Thread>(THREADS_KEY, isThread);
}

export async function saveThreads(threads: Thread[]): Promise<void> {
  await AsyncStorage.setItem(THREADS_KEY, JSON.stringify(threads));
}

export async function loadMessages(): Promise<ChatMessage[]> {
  return readList<ChatMessage>(MESSAGES_KEY, isMessage);
}

export async function saveMessages(messages: ChatMessage[]): Promise<void> {
  await AsyncStorage.setItem(MESSAGES_KEY, JSON.stringify(messages.slice(-500)));
}

function isThread(value: unknown): value is Thread {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const thread = value as Thread;
  return typeof thread.peerId === 'string' && typeof thread.name === 'string';
}

function isMessage(value: unknown): value is ChatMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const message = value as ChatMessage;
  return (
    typeof message.id === 'string' &&
    typeof message.peerId === 'string' &&
    typeof message.fromMe === 'boolean' &&
    typeof message.text === 'string' &&
    typeof message.ts === 'number'
  );
}

async function readList<T>(key: string, guard: (value: unknown) => value is T): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(guard) : [];
  } catch {
    return [];
  }
}
