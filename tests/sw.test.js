/**
 * Unit tests for sw.js – the ELAMAR PWA service worker.
 *
 * The service worker registers its handlers against the global `self` at load
 * time, so each test loads a fresh copy of the module with a mocked service
 * worker global scope and then invokes the captured handlers directly.
 */

const path = require('path');
const SW_PATH = path.resolve(__dirname, '..', 'sw.js');
const CACHE_NAME = 'elamar-v1.0';

/** Builds an event whose `waitUntil` / `respondWith` capture the passed value. */
function makeEvent(extra = {}) {
  const event = { ...extra };
  event.waitUntil = jest.fn((p) => {
    event._waited = p;
    return p;
  });
  event.respondWith = jest.fn((p) => {
    event._responded = p;
    return p;
  });
  return event;
}

/**
 * Loads sw.js in isolation with a mocked global scope and returns the captured
 * event handlers plus the mocks used to build them.
 */
function loadServiceWorker({ cacheFactory, fetchImpl } = {}) {
  const handlers = {};

  const cacheStore = new Map();
  const openedCaches = new Map();
  const makeCache = () => ({
    addAll: jest.fn(() => Promise.resolve()),
    put: jest.fn((req, res) => Promise.resolve()),
    match: jest.fn(() => Promise.resolve(undefined)),
  });

  const caches = cacheFactory || {
    _keys: ['elamar-old', CACHE_NAME],
    open: jest.fn((name) => {
      if (!openedCaches.has(name)) openedCaches.set(name, makeCache());
      return Promise.resolve(openedCaches.get(name));
    }),
    keys: jest.fn(function () {
      return Promise.resolve(this._keys);
    }),
    delete: jest.fn(() => Promise.resolve(true)),
    match: jest.fn(() => Promise.resolve(undefined)),
    _opened: openedCaches,
  };

  const self = {
    addEventListener: jest.fn((type, handler) => {
      handlers[type] = handler;
    }),
    skipWaiting: jest.fn(() => Promise.resolve()),
    clients: { claim: jest.fn(() => Promise.resolve()) },
  };

  const fetchMock = jest.fn(fetchImpl || (() => Promise.resolve({ ok: true })));

  global.self = self;
  global.caches = caches;
  global.fetch = fetchMock;

  jest.isolateModules(() => {
    require(SW_PATH);
  });

  return { handlers, self, caches, fetchMock, openedCaches };
}

afterEach(() => {
  delete global.self;
  delete global.caches;
  delete global.fetch;
  jest.clearAllMocks();
});

describe('service worker registration', () => {
  test('registers install, activate, fetch and message handlers', () => {
    const { handlers, self } = loadServiceWorker();
    expect(self.addEventListener).toHaveBeenCalledTimes(4);
    expect(Object.keys(handlers).sort()).toEqual(
      ['activate', 'fetch', 'install', 'message'].sort()
    );
  });
});

describe('install handler', () => {
  test('pre-caches the static assets and skips waiting', async () => {
    const { handlers, caches, self, openedCaches } = loadServiceWorker();
    const event = makeEvent();

    handlers.install(event);
    expect(event.waitUntil).toHaveBeenCalledTimes(1);
    await event._waited;

    expect(caches.open).toHaveBeenCalledWith(CACHE_NAME);
    const cache = openedCaches.get(CACHE_NAME);
    expect(cache.addAll).toHaveBeenCalledWith([
      './index.html',
      './manifest.json',
      './icon-192.png',
      './icon-512.png',
      './icon-maskable.png',
    ]);
    expect(self.skipWaiting).toHaveBeenCalled();
  });
});

describe('activate handler', () => {
  test('deletes stale caches and claims clients', async () => {
    const { handlers, caches, self } = loadServiceWorker();
    const event = makeEvent();

    handlers.activate(event);
    await event._waited;

    expect(caches.keys).toHaveBeenCalled();
    // Only the outdated cache should be removed, never the current one.
    expect(caches.delete).toHaveBeenCalledTimes(1);
    expect(caches.delete).toHaveBeenCalledWith('elamar-old');
    expect(caches.delete).not.toHaveBeenCalledWith(CACHE_NAME);
    expect(self.clients.claim).toHaveBeenCalled();
  });

  test('keeps all caches when none are stale', async () => {
    const { handlers, caches } = loadServiceWorker({
      cacheFactory: {
        _keys: [CACHE_NAME],
        keys: jest.fn(function () {
          return Promise.resolve(this._keys);
        }),
        delete: jest.fn(() => Promise.resolve(true)),
      },
    });
    const event = makeEvent();

    handlers.activate(event);
    await event._waited;

    expect(caches.delete).not.toHaveBeenCalled();
  });
});

describe('fetch handler – network-first hosts', () => {
  test.each([
    'https://firebaseio.com/data',
    'https://firestore.googleapis.com/v1',
    'https://accounts.google.com/o/oauth2',
    'https://www.gstatic.com/firebasejs/app.js',
  ])('uses the network first for %s', async (url) => {
    const networkResponse = { ok: true, _from: 'network' };
    const { handlers, fetchMock } = loadServiceWorker({
      fetchImpl: () => Promise.resolve(networkResponse),
    });
    const request = { url };
    const event = makeEvent({ request });

    handlers.fetch(event);
    expect(event.respondWith).toHaveBeenCalledTimes(1);
    const result = await event._responded;

    expect(fetchMock).toHaveBeenCalledWith(request);
    expect(result).toBe(networkResponse);
  });

  test('falls back to the cache when the network fails', async () => {
    const cached = { _from: 'cache' };
    const caches = {
      match: jest.fn(() => Promise.resolve(cached)),
      open: jest.fn(),
      keys: jest.fn(() => Promise.resolve([])),
      delete: jest.fn(),
    };
    const { handlers } = loadServiceWorker({
      cacheFactory: caches,
      fetchImpl: () => Promise.reject(new Error('offline')),
    });
    const request = { url: 'https://firebaseio.com/data' };
    const event = makeEvent({ request });

    handlers.fetch(event);
    const result = await event._responded;

    expect(caches.match).toHaveBeenCalledWith(request);
    expect(result).toBe(cached);
  });
});

describe('fetch handler – cache-first app assets', () => {
  test('returns the cached response immediately when present', async () => {
    const cached = { ok: true, _from: 'cache' };
    const caches = {
      match: jest.fn(() => Promise.resolve(cached)),
      open: jest.fn(),
      keys: jest.fn(() => Promise.resolve([])),
      delete: jest.fn(),
    };
    const { handlers, fetchMock } = loadServiceWorker({
      cacheFactory: caches,
      fetchImpl: () => Promise.resolve({ ok: true }),
    });
    const request = { url: 'https://example.com/index.html' };
    const event = makeEvent({ request });

    handlers.fetch(event);
    const result = await event._responded;

    expect(result).toBe(cached);
  });

  test('fetches and stores a fresh copy when nothing is cached', async () => {
    const putCache = { put: jest.fn(() => Promise.resolve()) };
    const networkResponse = { ok: true, _from: 'network', clone: jest.fn(() => ({ cloned: true })) };
    const caches = {
      match: jest.fn(() => Promise.resolve(undefined)),
      open: jest.fn(() => Promise.resolve(putCache)),
      keys: jest.fn(() => Promise.resolve([])),
      delete: jest.fn(),
    };
    const { handlers, fetchMock } = loadServiceWorker({
      cacheFactory: caches,
      fetchImpl: () => Promise.resolve(networkResponse),
    });
    const request = { url: 'https://example.com/app.js' };
    const event = makeEvent({ request });

    handlers.fetch(event);
    const result = await event._responded;

    expect(fetchMock).toHaveBeenCalledWith(request);
    expect(result).toBe(networkResponse);
    // Allow the background caching promise to settle.
    await Promise.resolve();
    expect(caches.open).toHaveBeenCalledWith(CACHE_NAME);
    expect(networkResponse.clone).toHaveBeenCalled();
    expect(putCache.put).toHaveBeenCalledWith(request, { cloned: true });
  });

  test('does not cache a non-ok network response', async () => {
    const putCache = { put: jest.fn() };
    const networkResponse = { ok: false, clone: jest.fn() };
    const caches = {
      match: jest.fn(() => Promise.resolve(undefined)),
      open: jest.fn(() => Promise.resolve(putCache)),
      keys: jest.fn(() => Promise.resolve([])),
      delete: jest.fn(),
    };
    const { handlers } = loadServiceWorker({
      cacheFactory: caches,
      fetchImpl: () => Promise.resolve(networkResponse),
    });
    const event = makeEvent({ request: { url: 'https://example.com/app.js' } });

    handlers.fetch(event);
    await event._responded;
    await Promise.resolve();

    expect(networkResponse.clone).not.toHaveBeenCalled();
    expect(putCache.put).not.toHaveBeenCalled();
  });
});

describe('message handler', () => {
  test('skips waiting when it receives SKIP_WAITING', () => {
    const { handlers, self } = loadServiceWorker();
    handlers.message({ data: 'SKIP_WAITING' });
    expect(self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  test('ignores unrelated messages', () => {
    const { handlers, self } = loadServiceWorker();
    handlers.message({ data: 'SOMETHING_ELSE' });
    expect(self.skipWaiting).not.toHaveBeenCalled();
  });
});
