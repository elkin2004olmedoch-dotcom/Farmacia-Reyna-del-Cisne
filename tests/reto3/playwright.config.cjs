const {defineConfig} = require('@playwright/test');
const previous = require('../reto2/playwright.config.cjs');
const baseURL = 'http://localhost:3313';
module.exports = defineConfig({
  ...previous, testDir: __dirname, outputDir: '../../test-results/reto3-artifacts',
  reporter: [['list']], use: {...previous.use, baseURL},
  webServer: {...previous.webServer, command: 'node tests/reto2/browser-server.cjs 3313', url: baseURL + '/api/salud'}
});
