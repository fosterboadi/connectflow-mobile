import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const output = 'dist';
execFileSync(process.execPath, ['node_modules/expo/bin/cli', 'export', '--platform', 'web', '--output-dir', output, ...process.argv.slice(2)], { stdio: 'inherit' });

// Vercel drops node_modules paths from uploaded static files. Move Metro's
// dependency assets and update their public URLs before uploading the export.
const original = join(output, 'assets', 'node_modules');
if (existsSync(original)) {
  renameSync(original, join(output, 'assets', 'dependencies'));
  const bundles = join(output, '_expo', 'static', 'js', 'web');
  for (const file of readdirSync(bundles).filter((name) => name.endsWith('.js'))) {
    const path = join(bundles, file);
    const source = readFileSync(path, 'utf8');
    writeFileSync(path, source.replaceAll('/assets/node_modules/', '/assets/dependencies/'));
  }
}
