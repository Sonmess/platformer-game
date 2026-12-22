// The e2e suite in two phases (2026-12-22): first the game's specs (project `game`, 3 workers), then the FPS checks
// (project `performance`) alone, so nothing else loads the machine while they measure.
//
//   node tools/e2e.mjs            the full suite (npm run test:e2e)
//   node tools/e2e.mjs --quick    without the slow specs and the FPS checks (npm run test:quick; E2E_QUICK in the config)
//
// Any other argument goes to Playwright in both phases (a spec file, -g "…", --workers 2, --reporter=line …); a filter
// that leaves a phase without tests skips it. The exit code is non-zero when either phase failed.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Windows' power mode "Best power efficiency" holds the GPU back: the game gets ~45 FPS headless, the FPS checks fail and
// the physics specs flake with several workers (2026-12-22). Only a warning: the run goes on.
const EFFICIENCY = '961cc777-2547-4f9d-8174-7d86181b8a7a';
if (process.platform === 'win32') {
    const reg = spawnSync('reg', ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\User\\PowerSchemes', '/v', 'ActiveOverlayAcPowerScheme'], { encoding: 'utf8' });
    if (reg.stdout?.includes(EFFICIENCY)) {
        console.warn('\n⚠  Windows is in the power mode "Best power efficiency": switch it to "Best performance" (Settings → System →\n   Power & battery → Power mode), or the FPS checks fail and the physics tests flake.\n');
    }
}

const cli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const args = process.argv.slice(2);
const quick = args.includes('--quick');
const rest = args.filter(a => a !== '--quick');
const env = quick ? { ...process.env, E2E_QUICK: '1' } : process.env;

const phases = quick ? ['game'] : ['game', 'performance'];
let failed = false;
for (const project of phases) {
    const run = spawnSync(process.execPath, [cli, 'test', `--project=${project}`, '--pass-with-no-tests', ...rest], { stdio: 'inherit', env });
    if (run.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
