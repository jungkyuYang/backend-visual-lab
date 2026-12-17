import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const gateScriptUrl = pathToFileURL(path.resolve(currentDir, 'check-ui-quality.mjs')).href;

const result = spawnSync(`ego-browser nodejs -e "await import('${gateScriptUrl}')"`, {
  stdio: 'inherit',
  shell: true,
});

process.exit(result.status ?? 1);
