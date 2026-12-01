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
