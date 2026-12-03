/* eslint-env jest */
jest.mock('lottie-react-native', () => {
  const React = require('react');
  const {View} = require('react-native');
  return function MockLottie(props) {
    return React.createElement(View, props);
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    setItem: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    getItem: jest.fn(async key => store.get(key) ?? null),
    removeItem: jest.fn(async key => {
      store.delete(key);
    }),
    clear: jest.fn(async () => {
      store.clear();
    }),
  };
});

global.fetch = jest.fn(async () => ({
  ok: true,
  json: async () => ({}),
}));

jest.mock('react-native-udp', () => ({
  createSocket: () => ({
    bind: () => undefined,
    close: () => undefined,
    send: () => undefined,
    on: () => undefined,
    setBroadcast: () => undefined,
    addMembership: () => undefined,
  }),
}));

jest.mock('react-native-tcp-socket', () => ({
  createServer: () => ({
    listen: () => undefined,
    close: () => undefined,
    on: () => undefined,
  }),
  createConnection: () => ({
    write: () => true,
    end: () => undefined,
    destroy: () => undefined,
    on: () => undefined,
  }),
}));

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: () => () => undefined,
  fetch: async () => ({
    type: 'wifi',
    isConnected: true,
    details: {ssid: 'Home', ipAddress: '192.168.1.8', subnet: '255.255.255.0'},
  }),
}));
