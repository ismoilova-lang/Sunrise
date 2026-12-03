import {Account} from './types';

function randomBytes(length: number): Uint8Array {
  const buffer = new Uint8Array(length);
  const cryptoApi = (globalThis as {crypto?: {getRandomValues: (bytes: Uint8Array) => Uint8Array}}).crypto;
  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(buffer);
  } else {
    for (let index = 0; index < buffer.length; index += 1) {
      buffer[index] = Math.floor(Math.random() * 256);
    }
  }
  return buffer;
}

export function randomId(bytes = 16): string {
  return Array.from(randomBytes(bytes), value => value.toString(16).padStart(2, '0')).join('');
}

export function validateName(name: string): string | null {
  const cleanName = name.trim();
  if (cleanName.length < 2 || cleanName.length > 32) {
    return 'Имя должно быть от 2 до 32 символов';
  }
  return null;
}

export function buildNamedAccount(name: string, existingId?: string, about = ''): Account {
  return {
    id: existingId ?? randomId(16),
    name: name.trim(),
    about: about.trim().slice(0, 80),
  };
}
