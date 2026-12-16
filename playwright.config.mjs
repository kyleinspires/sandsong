import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const toneFile = path.resolve('tests/audio/tone-sequence.wav');
const LIVE = process.env.LIVE_URL || 'https://kyleinspires.github.io/sandsong/';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90000,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8123/sandsong/' },
  webServer: {
    command: 'node tools/serve.mjs 8123',
    url: 'http://localhost:8123/sandsong/',
    reuseExistingServer: true,
  },
  projects: [
    {
      name: 'chromium-phone',
      testIgnore: /live\.spec/,
      use: {
        ...devices['Pixel 7'],
        launchOptions: {
          args: [
            '--autoplay-policy=no-user-gesture-required',
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            `--use-file-for-fake-audio-capture=${toneFile}`,
            '--enable-unsafe-swiftshader',
          ],
        },
      },
    },
    {
      name: 'webkit-phone',
      testIgnore: /live\.spec/,
      use: { ...devices['iPhone 14'] },
    },
    {
      name: 'live-chromium',
      testMatch: /live\.spec/,
      use: { ...devices['Pixel 7'], baseURL: LIVE },
    },
    {
      name: 'live-webkit',
      testMatch: /live\.spec/,
      use: { ...devices['iPhone 14'], baseURL: LIVE },
    },
  ],
});
