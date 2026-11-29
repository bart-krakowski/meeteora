import { accounts, sessions, users, verifications } from './auth-schema';

export * from './schema';

export const authSchema = { users, sessions, accounts, verifications };
export { createDatabase, type Database, type DatabaseExecutor } from './client';
export { MIGRATIONS_FOLDER, runMigrations } from './migrate';
