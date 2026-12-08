import type { Database } from '@meeteora/db';
import { createAuth } from './auth';

export const auth = createAuth({
  db: {} as Database,
  secret: 'cli-only-secret-not-used-at-runtime',
  baseURL: 'http://localhost:3000',
  trustedOrigins: [],
});
