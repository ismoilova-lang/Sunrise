export type Account = {
  id: string;
  name: string;
  about: string;
};

export type Peer = {
  id: string;
  name: string;
  about: string;
  host: string;
  port: number;
  lastSeen: number;
};

export type ChatMessage = {
  id: string;
  peerId: string;
  fromMe: boolean;
  text: string;
  ts: number;
};

export type Thread = {
  peerId: string;
  name: string;
  about: string;
  host: string;
  port: number;
  pinned: boolean;
};

export type WifiLink = {
  connected: boolean;
  ssid: string | null;
  ipAddress: string | null;
  subnet: string | null;
};
