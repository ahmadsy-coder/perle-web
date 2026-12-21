import { rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const generatedFile = resolve('src/environments/environment.production.generated.ts');
let exitCode = 0;

try {
  const generator = spawnSync(
    process.execPath,
    [resolve('scripts/generate-environment.mjs'), 'production'],
    { stdio: 'inherit' },
  );

  if (generator.error) {
    throw generator.error;
  }

  if (generator.status !== 0) {
    exitCode = generator.status ?? 1;
  } else {
    const build = spawnSync(
      process.execPath,
      [resolve('node_modules/@angular/cli/bin/ng.js'), 'build', '--configuration', 'production'],
      { stdio: 'inherit' },
    );

    if (build.error) {
      throw build.error;
    }

    exitCode = build.status ?? 1;
  }
} finally {
  await rm(generatedFile, { force: true });
}

process.exitCode = exitCode;
