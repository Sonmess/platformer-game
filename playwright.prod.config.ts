import { defineConfig } from '@playwright/test';

// The production build (M9 step 5): `npm run test:prod` builds the game and serves dist/ from a sub-folder, as GitHub
// Pages does (/<repository>/), then plays the start on an emulated phone. No test API there: only what a player sees.
const gpuArgs = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [];
const PORT = 4173;
export const PROD_BASE = '/lost-cat/';
/** The PostHog key this build is made with (M17 step 5): a made-up one, so the statistics run as in production while
 *  the specs catch every request to /ingest (tests/prod/analytics.spec.ts); nothing reaches PostHog. */
export const PROD_POSTHOG_KEY = 'phc_test_build_not_a_real_key';

export default defineConfig({
    testDir: 'tests/prod',
    workers: 1,
    use: {
        baseURL: `http://localhost:${PORT}`,
        locale: 'sk-SK',
        launchOptions: { args: [...gpuArgs, '--mute-audio'] }
    },
    webServer: {
        command: `npm run build && npx vite preview --config vite/config.prod.mjs --base ${PROD_BASE} --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}${PROD_BASE}`,
        reuseExistingServer: false,
        timeout: 180_000,
        env: { VITE_POSTHOG_KEY: PROD_POSTHOG_KEY }
    }
});
