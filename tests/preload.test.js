/**
 * Unit tests for preload.js – the Electron context bridge.
 *
 * `electron` is mocked so the exposed API can be inspected without a running
 * Electron runtime.
 */

const path = require('path');
const PRELOAD_PATH = path.resolve(__dirname, '..', 'preload.js');

const mockExpose = jest.fn();
jest.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (...args) => mockExpose(...args) },
}));
const exposeInMainWorld = mockExpose;

function loadPreload() {
  jest.isolateModules(() => {
    require(PRELOAD_PATH);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('preload context bridge', () => {
  test('exposes a single ELAMAR namespace', () => {
    loadPreload();
    expect(exposeInMainWorld).toHaveBeenCalledTimes(1);
    expect(exposeInMainWorld.mock.calls[0][0]).toBe('ELAMAR');
  });

  test('exposes the app metadata with the current platform', () => {
    loadPreload();
    const api = exposeInMainWorld.mock.calls[0][1];
    expect(api).toEqual({
      appName: 'ELAMAR ERP',
      version: '1.0.0',
      platform: process.platform,
    });
  });
});
