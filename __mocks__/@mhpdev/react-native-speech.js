module.exports = {
  __esModule: true,
  default: {
    getEngines: jest.fn(async () => []),
    setEngine: jest.fn(async () => {}),
    getAvailableVoices: jest.fn(async () => []),
    speak: jest.fn(async () => 'id-1'),
    stop: jest.fn(async () => {}),
    onFinish: jest.fn(() => ({ remove: jest.fn() })),
    onStopped: jest.fn(() => ({ remove: jest.fn() })),
    onError: jest.fn(() => ({ remove: jest.fn() })),
  },
};
