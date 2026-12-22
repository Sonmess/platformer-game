import { defineConfig } from '@playwright/test';

// Headless Chromium renders WebGL in software (SwiftShader) by default; with several workers the
// parallax layers then drop frames and the physics tests flake. On Windows, render on the real GPU.
const gpuArgs = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [];
// Tests never make a sound (the specs read the sfx log and music state, not audio output).
const muteArgs = ['--mute-audio'];
// The dev server's port: 8080, or E2E_PORT, so a worktree (or another session) runs its own server beside it.
const PORT = Number(process.env.E2E_PORT ?? 8080);
// The FPS checks measure the machine: project `performance`, run after the rest, alone (tools/e2e.mjs, npm run test:e2e).
const PERF = /performance\.spec\.ts/;
// `npm run test:quick` (E2E_QUICK): leaves out the slowest files and the tests tagged @slow (the restart loops, the whole
// rides and fights): for day-to-day work; the full suite at the end of a step or a milestone.
const QUICK = !!process.env.E2E_QUICK;
const SLOW_FILES = [/route\.spec\.ts/, /language\.spec\.ts/];

export default defineConfig({
    testDir: 'tests/e2e',
    // Physics tests feed input per frame; with too many parallel browsers frames stretch and they flake. On the 8-core
    // laptop in Windows' "Best performance" power mode (2026-12-22) 4 held while the machine was otherwise quiet, but not
    // with other work going on beside the run: 3 by default, `--workers 4` on a quiet machine. In "Best power efficiency"
    // one browser alone gets ~45 FPS and the physics tests flake (tools/e2e.mjs warns).
    workers: 3,
    // Every test runs on its own page, so the tests of one file may share the workers too (route.spec's sections).
    fullyParallel: true,
    use: {
        baseURL: `http://localhost:${PORT}`,
        // The game picks its language from the browser on a first visit (M10); the specs read the Slovak texts.
        locale: 'sk-SK',
        launchOptions: { args: [...gpuArgs, ...muteArgs] }
    },
    projects: [
        { name: 'game', testIgnore: QUICK ? [PERF, ...SLOW_FILES] : PERF, grepInvert: QUICK ? /@slow/ : undefined },
        { name: 'performance', testMatch: PERF, workers: 1 }
    ],
    webServer: {
        command: `npm run dev -- --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: true
    }
});
