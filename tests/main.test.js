/**
 * Unit tests for main.js – the Electron main process entry point.
 *
 * `electron` is mocked so the module can run under Node. The module wires up
 * its lifecycle callbacks at load time, so the mocks capture those callbacks
 * and the tests invoke them to exercise window creation and app shutdown.
 */

const path = require('path');
const MAIN_PATH = path.resolve(__dirname, '..', 'main.js');

// Shared mock state, reset before each load.
let mockState;

jest.mock('electron', () => {
  const whenReadyThen = jest.fn();
  return {
    __state: null,
    app: {
      whenReady: jest.fn(() => ({ then: whenReadyThen })),
      on: jest.fn(),
      quit: jest.fn(),
    },
    BrowserWindow: jest.fn(function (opts) {
      this.opts = opts;
      this.loadFile = jest.fn();
    }),
    Menu: { setApplicationMenu: jest.fn() },
    __whenReadyThen: whenReadyThen,
  };
});

const electron = require('electron');

function loadMain() {
  jest.isolateModules(() => {
    require(MAIN_PATH);
  });
  // Retrieve the callback registered via app.on for a given event.
  const onCall = (evt) => electron.app.on.mock.calls.find((c) => c[0] === evt);
  return {
    readyCallback: electron.__whenReadyThen.mock.calls[0][0],
    windowAllClosedCallback: onCall('window-all-closed')[1],
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  electron.BrowserWindow.getAllWindows = jest.fn(() => []);
});

describe('module load', () => {
  test('registers whenReady and window-all-closed lifecycle hooks', () => {
    loadMain();
    expect(electron.app.whenReady).toHaveBeenCalledTimes(1);
    expect(electron.app.on).toHaveBeenCalledWith(
      'window-all-closed',
      expect.any(Function)
    );
  });
});

describe('createWindow (via whenReady)', () => {
  test('creates a BrowserWindow with the expected configuration', () => {
    const { readyCallback } = loadMain();
    readyCallback();

    expect(electron.BrowserWindow).toHaveBeenCalledTimes(1);
    const win = electron.BrowserWindow.mock.instances[0];
    expect(win.opts).toMatchObject({
      width: 1280,
      height: 820,
      minWidth: 400,
      minHeight: 600,
      title: 'ELAMAR – Equipment Management',
      backgroundColor: '#0f172a',
      autoHideMenuBar: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: false,
      },
    });
  });

  test('removes the default application menu and loads src/index.html', () => {
    const { readyCallback } = loadMain();
    readyCallback();

    expect(electron.Menu.setApplicationMenu).toHaveBeenCalledWith(null);
    const win = electron.BrowserWindow.mock.instances[0];
    expect(win.loadFile).toHaveBeenCalledTimes(1);
    const loaded = win.loadFile.mock.calls[0][0];
    expect(loaded).toContain(path.join('src', 'index.html'));
  });

  test('registers an activate handler that reopens a window only when none exist', () => {
    const { readyCallback } = loadMain();
    readyCallback();

    const activateCall = electron.app.on.mock.calls.find(
      (c) => c[0] === 'activate'
    );
    expect(activateCall).toBeDefined();
    const activate = activateCall[1];

    // No windows open -> a new one is created.
    electron.BrowserWindow.getAllWindows.mockReturnValue([]);
    const before = electron.BrowserWindow.mock.instances.length;
    activate();
    expect(electron.BrowserWindow.mock.instances.length).toBe(before + 1);

    // A window already open -> nothing new is created.
    electron.BrowserWindow.getAllWindows.mockReturnValue([{}]);
    const after = electron.BrowserWindow.mock.instances.length;
    activate();
    expect(electron.BrowserWindow.mock.instances.length).toBe(after);
  });
});

describe('window-all-closed handler', () => {
  const originalPlatform = process.platform;
  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform });
  });

  test('quits the app on non-macOS platforms', () => {
    const { windowAllClosedCallback } = loadMain();
    Object.defineProperty(process, 'platform', { value: 'win32' });
    windowAllClosedCallback();
    expect(electron.app.quit).toHaveBeenCalledTimes(1);
  });

  test('does not quit on macOS', () => {
    const { windowAllClosedCallback } = loadMain();
    Object.defineProperty(process, 'platform', { value: 'darwin' });
    windowAllClosedCallback();
    expect(electron.app.quit).not.toHaveBeenCalled();
  });
});
