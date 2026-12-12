// Builds the package in two formats from the same sources:
//   dist/cjs  CommonJS, consumed by the NestJS backend
//   dist/esm  ES modules, consumed by Vite (web) and Metro (mobile)
// Pass --watch to rebuild both whenever a source file changes.
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const packageRoot = path.resolve(__dirname, '..');
const tsc = require.resolve('typescript/bin/tsc');
const builds = ['tsconfig.json', 'tsconfig.esm.json'];

// Tells module loaders that the .js files in dist/esm are ES modules.
function writeEsmMarker() {
  const marker = path.join(packageRoot, 'dist/esm/package.json');
  fs.mkdirSync(path.dirname(marker), { recursive: true });
  fs.writeFileSync(marker, JSON.stringify({ type: 'module' }, null, 2) + '\n');
}

function buildOnce() {
  fs.rmSync(path.join(packageRoot, 'dist'), { recursive: true, force: true });
  for (const config of builds) {
    const result = spawnSync(process.execPath, [tsc, '-p', config], {
      cwd: packageRoot,
      stdio: 'inherit',
    });
    if (result.status !== 0) {
      process.exit(result.status ?? 1);
    }
  }
  writeEsmMarker();
}

function watch() {
  writeEsmMarker();
  const children = builds.map((config) =>
    spawn(process.execPath, [tsc, '-p', config, '--watch', '--preserveWatchOutput'], {
      cwd: packageRoot,
      stdio: 'inherit',
    }),
  );

  // If one watcher dies, stop the other too so the command cannot hang silently.
  let finished = false;
  const stop = (code) => {
    if (finished) return;
    finished = true;
    for (const child of children) child.kill();
    process.exit(code);
  };

  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));
  for (const child of children) child.on('exit', (code) => stop(code ?? 0));
}

if (process.argv.includes('--watch')) {
  watch();
} else {
  buildOnce();
}
