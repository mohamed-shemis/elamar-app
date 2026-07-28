/**
 * Jest configuration for the ELAMAR project.
 *
 * Coverage is collected from the standalone JavaScript modules that make up
 * the Electron main process, the preload bridge and the PWA service worker.
 * The bundled `index.html` / `download.html` files are excluded because their
 * logic is inlined into markup and is not consumed as a module.
 */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  collectCoverageFrom: [
    'main.js',
    'preload.js',
    'sw.js',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'text-summary', 'lcov'],
};
