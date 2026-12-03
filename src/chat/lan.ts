/* eslint-disable no-bitwise */
import dgram from 'react-native-udp';
import TcpSocket from 'react-native-tcp-socket';
import {Peer} from './types';

const UDP_PORT = 47831;
const TCP_PORT = 47832;
const GROUP = '239.255.42.99';
const PEER_TTL_MS = 9000;

export type IncomingChat = {
  msgId: string;
  fromId: string;
  fromName: string;
  text: string;
  ts: number;
};

type Identity = {
  id: string;
  name: string;
};

type UdpSocket = {
  bind: (port: number, callback: () => void) => void;
  close: () => void;
  send: (
    msg: string,
    offset: number | undefined,
    length: number | undefined,
    port: number,
    address: string,
    callback?: (error?: Error) => void,
  ) => void;
  on: (event: string, listener: (arg?: unknown, extra?: {address?: string}) => void) => void;
  setBroadcast: (flag: boolean) => void;
  addMembership: (address: string) => void;
};

type TcpClient = {
  write: (data: string) => boolean;
  end: () => void;
  destroy: () => void;
  on: (event: string, listener: (...args: never[]) => void) => void;
};

export function broadcastAddress(ip: string, subnet: string): string | null {
  const ipParts = ip.split('.').map(Number);
  const maskParts = subnet.split('.').map(Number);
  if (ipParts.length !== 4 || maskParts.length !== 4) {
    return null;
  }
  if (ipParts.some(part => Number.isNaN(part) || part < 0 || part > 255)) {
    return null;
  }
  if (maskParts.some(part => Number.isNaN(part) || part < 0 || part > 255)) {
    return null;
  }
  return ipParts.map((part, index) => (part | (~maskParts[index] & 255)) & 255).join('.');
}

function asText(data: unknown): string {
  if (typeof data === 'string') {
    return data;
  }
  if (data instanceof Uint8Array) {
    const encoded = Array.from(data, byte => `%${byte.toString(16).padStart(2, '0')}`).join('');
    try {
      return decodeURIComponent(encoded);
    } catch {
      return '';
    }
  }
  return '';
}

export class LanChat {
  private identity: Identity | null = null;
  private udp: UdpSocket | null = null;
  private server: {close: () => void} | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private peers = new Map<string, Peer>();
  private targets: string[] = ['255.255.255.255', GROUP];
  private onPeers: (peers: Peer[]) => void = () => undefined;
  private onChat: (message: IncomingChat) => void = () => undefined;
  private waiters = new Map<string, () => void>();
  private seen = new Set<string>();

  setHandlers(onPeers: (peers: Peer[]) => void, onChat: (message: IncomingChat) => void) {
    this.onPeers = onPeers;
    this.onChat = onChat;
  }

  setRoute(ip: string | null, subnet: string | null) {
    const targets = ['255.255.255.255', GROUP];
    if (ip && ip !== '0.0.0.0') {
      const mask = subnet && subnet !== '0.0.0.0' ? subnet : '255.255.255.0';
      const directed = broadcastAddress(ip, mask);
      if (directed && directed !== ip) {
        targets.unshift(directed);
      }
    }
    this.targets = targets;
  }

  start(identity: Identity) {
    this.stop();
    this.identity = identity;
    const socket = dgram.createSocket({type: 'udp4', reusePort: true}) as unknown as UdpSocket;
    this.udp = socket;
    socket.on('error', () => undefined);
    socket.on('message', (msg, rinfo) => {
      this.receivePacket(asText(msg), rinfo?.address ?? '');
    });
    socket.bind(UDP_PORT, () => {
      try {
        socket.setBroadcast(true);
        socket.addMembership(GROUP);
      } catch {
        // Broadcast still carries the announcement if the group cannot be joined.
      }
      this.announce();
    });

    const server = TcpSocket.createServer(connection => {
      this.readConnection(connection as unknown as TcpClient);
    });
    server.on('error', () => undefined);
    server.listen({port: TCP_PORT, host: '0.0.0.0', reuseAddress: true});
    this.server = server;
    this.timer = setInterval(() => {
      this.announce();
      this.prune();
    }, 3000);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.udp?.close();
    } catch {
      // The socket may already be closed.
    }
    try {
      this.server?.close();
    } catch {
      // The server may already be closed.
    }
    this.udp = null;
    this.server = null;
    this.peers.clear();
    this.onPeers([]);
  }

  async send(peer: Peer, message: IncomingChat): Promise<void> {
    const packet = JSON.stringify({
      type: 'chat',
      msgId: message.msgId,
      fromId: message.fromId,
      fromName: message.fromName,
      text: message.text,
      ts: message.ts,
    });
    const payload = `${packet}\n`;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) {
          return;
        }
        settled = true;
        clearInterval(timer);
        clearTimeout(giveUp);
        this.waiters.delete(message.msgId);
        if (ok) {
          resolve();
        } else {
          reject(new Error('offline'));
        }
      };
      this.waiters.set(message.msgId, () => finish(true));
      const burst = () => {
        try {
          this.udp?.send(packet, undefined, undefined, UDP_PORT, peer.host);
        } catch {
          // The next attempt still goes out over UDP and TCP.
        }
      };
      burst();
      const timer = setInterval(burst, 200);
      this.sendTcp(peer, payload, message.msgId, () => finish(true));
      const giveUp = setTimeout(() => finish(false), 3500);
    });
  }

  private sendTcp(peer: Peer, payload: string, msgId: string, onAck: () => void) {
    try {
      const client = TcpSocket.createConnection({port: peer.port, host: peer.host, connectTimeout: 2500}, () => {
        client.end(payload);
      });
      client.on('data', (chunk: unknown) => {
        if (asText(chunk).includes(msgId)) {
          onAck();
        }
      });
      client.on('error', () => undefined);
      setTimeout(() => {
        try {
          client.destroy();
        } catch {
          // The socket is already closed.
        }
      }, 3600);
    } catch {
      // UDP keeps retrying until the receiver confirms the message.
    }
  }

  private announce() {
    if (!this.identity || !this.udp) {
      return;
    }
    const packet = JSON.stringify({
      v: 1,
      type: 'hello',
      id: this.identity.id,
      name: this.identity.name,
      port: TCP_PORT,
    });
    this.targets.forEach(address => {
      try {
        this.udp?.send(packet, undefined, undefined, UDP_PORT, address);
      } catch {
        // A single bad route should not stop the other announcements.
      }
    });
  }

  private receivePacket(raw: string, host: string) {
    if (!this.identity || !host) {
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (typeof parsed !== 'object' || parsed === null) {
      return;
    }
    const packet = parsed as {type?: string; msgId?: string; id?: string; name?: string; port?: number};
    if (packet.type === 'ack' && typeof packet.msgId === 'string') {
      this.waiters.get(packet.msgId)?.();
      return;
    }
    if (packet.type === 'chat') {
      const message = parseIncoming(raw);
      if (!message || message.fromId === this.identity.id) {
        return;
      }
      this.confirm(host, message.msgId);
      this.acceptChat(message);
      return;
    }
    this.receiveHello(raw, host);
  }

  private confirm(host: string, msgId: string) {
    const ack = JSON.stringify({type: 'ack', msgId});
    try {
      this.udp?.send(ack, undefined, undefined, UDP_PORT, host);
    } catch {
      // The TCP reply still confirms delivery.
    }
  }

  private acceptChat(message: IncomingChat) {
    if (this.seen.has(message.msgId)) {
      return;
    }
    this.seen.add(message.msgId);
    if (this.seen.size > 400) {
      const oldest = this.seen.values().next().value;
      if (oldest) {
        this.seen.delete(oldest);
      }
    }
    this.onChat(message);
  }

  private receiveHello(raw: string, host: string) {
    if (!this.identity || !host) {
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (typeof parsed !== 'object' || parsed === null) {
      return;
    }
    const hello = parsed as {type?: string; id?: string; name?: string; port?: number};
    if (hello.type !== 'hello' || hello.id === this.identity.id) {
      return;
    }
    if (typeof hello.id !== 'string' || typeof hello.name !== 'string' || hello.port !== TCP_PORT) {
      return;
    }
    this.peers.set(hello.id, {
      id: hello.id,
      name: hello.name.slice(0, 40),
      about: '',
      host,
      port: hello.port,
      lastSeen: Date.now(),
    });
    this.onPeers(this.currentPeers());
  }

  private readConnection(socket: TcpClient) {
    let buffer = '';
    const take = (chunk: unknown) => {
      buffer += asText(chunk);
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        const message = parseIncoming(line);
        if (message && message.fromId !== this.identity?.id) {
          socket.write(`${JSON.stringify({type: 'ack', msgId: message.msgId})}\n`);
          this.acceptChat(message);
        }
        newline = buffer.indexOf('\n');
      }
    };
    socket.on('data', take as (...args: never[]) => void);
    socket.on('error', () => undefined);
  }

  private prune() {
    const now = Date.now();
    let changed = false;
    this.peers.forEach((peer, id) => {
      if (now - peer.lastSeen > PEER_TTL_MS) {
        this.peers.delete(id);
        changed = true;
      }
    });
    if (changed) {
      this.onPeers(this.currentPeers());
    }
  }

  private currentPeers(): Peer[] {
    return Array.from(this.peers.values()).sort((left, right) => left.name.localeCompare(right.name, 'ru'));
  }
}

function parseIncoming(line: string): IncomingChat | null {
  try {
    const value: unknown = JSON.parse(line);
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    const message = value as {
      type?: string;
      msgId?: string;
      fromId?: string;
      fromName?: string;
      text?: string;
      ts?: number;
    };
    if (message.type !== 'chat' || typeof message.msgId !== 'string' || typeof message.fromId !== 'string') {
      return null;
    }
    if (typeof message.text !== 'string' || message.text.trim().length === 0 || message.text.length > 2000) {
      return null;
    }
    return {
      msgId: message.msgId,
      fromId: message.fromId,
      fromName: typeof message.fromName === 'string' ? message.fromName.slice(0, 40) : 'Собеседник',
      text: message.text,
      ts: typeof message.ts === 'number' ? message.ts : Date.now(),
    };
  } catch {
    return null;
  }
}
