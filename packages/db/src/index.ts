import { accounts, sessions, users, verifications } from './auth-schema';
import { invitations, memberships, organizations } from './schema';

export * from './schema';

export const authSchema = {
  users,
  sessions,
  accounts,
  verifications,
  organizations,
  memberships,
  invitations,
};
export { createDatabase, type Database, type DatabaseExecutor } from './client';
export { MIGRATIONS_FOLDER, runMigrations } from './migrate';
