import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const assetsDir = new URL('../dist/assets/', import.meta.url);
const blockedPatterns = [
  /TanStackRouterDevtools/i,
  /ReactQueryDevtools/i,
  /FloatingTanStackRouterDevtools/i,
];

const files = await readdir(assetsDir);
const offenders = [];

for (const file of files) {
  if (!file.endsWith('.js')) continue;
  const content = await readFile(join(assetsDir.pathname, file), 'utf8');
  if (blockedPatterns.some((pattern) => pattern.test(file) || pattern.test(content))) {
    offenders.push(file);
  }
}

if (offenders.length > 0) {
  console.error(`Production bundle still includes devtools code: ${offenders.join(', ')}`);
  process.exit(1);
}

console.log('Production bundle check passed: no router/query devtools chunks found.');
