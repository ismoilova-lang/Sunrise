import {io, Socket} from 'socket.io-client';
import {IncomingChat} from './lan';
import {Peer} from './types';

export const SERVER_URL = 'http://192.168.1.125:47830';

type Waiter = {
  resolve: () => void;
  reject: (error: Error) => void;
};

export class ChatHub {
  private socket: Socket | null = null;
  private identity: {id: string; name: string; about: string} | null = null;
  private onPeers: (peers: Peer[]) => void = () => undefined;
  private onChat: (message: IncomingChat) => void = () => undefined;
  private onLink: (online: boolean) => void = () => undefined;
  private waiters = new Map<string, Waiter>();

  setRoute(_ip: string | null, _subnet: string | null) {
    // Phones talk through the Socket.IO server on this computer.
  }

  setHandlers(
    onPeers: (peers: Peer[]) => void,
    onChat: (message: IncomingChat) => void,
    onLink: (online: boolean) => void,
  ) {
    this.onPeers = onPeers;
    this.onChat = onChat;
    this.onLink = onLink;
  }

  start(identity: {id: string; name: string; about: string}) {
    this.stop();
    this.identity = identity;
    const socket = io(SERVER_URL, {
      transports: ['polling', 'websocket'],
      upgrade: true,
      reconnection: true,
      reconnectionDelay: 1500,
      timeout: 8000,
    });
    this.socket = socket;
    socket.on('connect', () => {
      this.onLink(true);
      socket.emit('hello', {id: this.identity?.id, name: this.identity?.name, about: this.identity?.about ?? ''});
    });
    socket.on('peers', (peers: unknown) => {
      this.applyPeers(peers);
    });
    socket.on('chat', (message: unknown) => {
      this.applyChat(message);
    });
    socket.on('ack', (message: unknown) => {
      this.applyAck(message);
    });
    socket.on('disconnect', () => {
      this.onLink(false);
      this.onPeers([]);
    });
  }

  updateProfile(name: string, about: string) {
    if (this.identity) {
      this.identity = {...this.identity, name, about};
    }
    this.socket?.emit('profile', {name, about});
  }

  stop() {
    this.waiters.forEach(waiter => waiter.reject(new Error('offline')));
    this.waiters.clear();
    const socket = this.socket;
    this.socket = null;
    this.identity = null;
    socket?.removeAllListeners();
    socket?.disconnect();
    this.onLink(false);
    this.onPeers([]);
  }

  async send(peer: Peer, message: IncomingChat): Promise<void> {
    const socket = this.socket;
    if (!socket?.connected || !this.identity) {
      throw new Error('offline');
    }
    socket.emit('chat', {
      msgId: message.msgId,
      fromId: this.identity.id,
      toId: peer.id,
      text: message.text,
      ts: message.ts,
    });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(message.msgId);
        reject(new Error('offline'));
      }, 4000);
      this.waiters.set(message.msgId, {
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: error => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
  }

  private applyPeers(value: unknown) {
    if (!Array.isArray(value)) {
      return;
    }
    const now = Date.now();
    this.onPeers(
      value
        .filter(
          (peer): peer is {id: string; name: string; about?: string} =>
            typeof peer === 'object' &&
            peer !== null &&
            typeof (peer as {id?: unknown}).id === 'string' &&
            typeof (peer as {name?: unknown}).name === 'string' &&
            (peer as {id: string}).id !== this.identity?.id,
        )
        .map(peer => ({
          id: peer.id,
          name: peer.name.slice(0, 40),
          about: typeof peer.about === 'string' ? peer.about.slice(0, 80) : '',
          host: 'server',
          port: 47830,
          lastSeen: now,
        })),
    );
  }

  private applyAck(value: unknown) {
    if (typeof value !== 'object' || value === null) {
      return;
    }
    const msgId = (value as {msgId?: unknown}).msgId;
    if (typeof msgId !== 'string') {
      return;
    }
    const waiter = this.waiters.get(msgId);
    this.waiters.delete(msgId);
    waiter?.resolve();
  }

  private applyChat(value: unknown) {
    if (typeof value !== 'object' || value === null) {
      return;
    }
    const message = value as {msgId?: unknown; fromId?: unknown; fromName?: unknown; text?: unknown; ts?: unknown};
    if (typeof message.msgId !== 'string' || typeof message.fromId !== 'string' || typeof message.text !== 'string') {
      return;
    }
    if (message.fromId === this.identity?.id || message.text.trim().length === 0 || message.text.length > 2000) {
      return;
    }
    this.onChat({
      msgId: message.msgId,
      fromId: message.fromId,
      fromName: typeof message.fromName === 'string' ? message.fromName.slice(0, 40) : 'Собеседник',
      text: message.text,
      ts: typeof message.ts === 'number' ? message.ts : Date.now(),
    });
  }
}
