import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const target = process.argv[2] ?? 'production';
const apiUrl = process.env.NG_APP_API_URL?.trim();

if (target !== 'production' && target !== 'development') {
  throw new Error(`Unknown build target: ${target}`);
}

if (target === 'development') {
  process.exit(0);
}

if (!apiUrl) {
  throw new Error(
    'NG_APP_API_URL is required for production builds. ' +
      'Set it to the complete backend URL including /api.',
  );
}

const template = resolve('src/environments/environment.production.ts');
const generatedFile = resolve('src/environments/environment.production.generated.ts');
const source = await readFile(template, 'utf8');
const apiUrlProperty = /apiUrl:\s*(['"][^'"]*['"])/;

if (!apiUrlProperty.test(source)) {
  throw new Error(`Could not find apiUrl property in ${template}`);
}

const generated = source.replace(apiUrlProperty, `apiUrl: ${JSON.stringify(apiUrl)}`);
await writeFile(generatedFile, generated, 'utf8');
console.log('Production API URL configured for build.');
