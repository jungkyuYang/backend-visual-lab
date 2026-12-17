import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type NodeEnvironment = 'development' | 'production' | 'test';

export interface ServerConfig {
  readonly port: number;
  readonly nodeEnv: NodeEnvironment;
  readonly dbPath: string;
  readonly corsOrigin: string;
  readonly staticWebDir: string;
  readonly logRequests: boolean;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.resolve(currentDir, '../../data/lab.db');
const defaultStaticWebDir = path.resolve(currentDir, '../../../web/dist');

function parseNodeEnv(raw: string | undefined): NodeEnvironment {
  if (raw === 'production' || raw === 'test' || raw === 'development') {
    return raw;
  }
  return 'development';
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') {
    return 4000;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${raw}" (expected integer 0..65535)`);
  }
  return parsed;
}

export function loadServerConfig(
  env: Record<string, string | undefined> = process.env,
): ServerConfig {
  const nodeEnv = parseNodeEnv(env.NODE_ENV);
  const port = parsePort(env.PORT);
  const dbPath = env.DB_PATH?.trim() ? path.resolve(env.DB_PATH.trim()) : defaultDbPath;
  const corsOrigin = env.CORS_ORIGIN?.trim() || '*';
  const staticWebDir = env.STATIC_WEB_DIR?.trim()
    ? path.resolve(env.STATIC_WEB_DIR.trim())
    : defaultStaticWebDir;
  const logRequests =
    env.LOG_REQUESTS !== undefined ? env.LOG_REQUESTS === 'true' : nodeEnv !== 'test';

  return {
    port,
    nodeEnv,
    dbPath,
    corsOrigin,
    staticWebDir,
    logRequests,
  };
}
