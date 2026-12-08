import { dash } from "@better-auth/infra";
import { authSchema, type Database } from "@meeteora/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export interface AuthOptions {
  db: Database;
  secret: string;
  baseURL: string;
  trustedOrigins: Array<string>;

  social?: {
    google?: OAuthCredentials;
  };
  onUserCreated?: (user: { id: string; name: string }) => Promise<void>;
}

export interface OAuthCredentials {
  clientId: string;
  clientSecret: string;
}

export function createAuth({
  db,
  secret,
  baseURL,
  trustedOrigins,
  social = {},
  onUserCreated,
}: AuthOptions) {
  return betterAuth({
    appName: "Meeteora",
    secret,
    baseURL,
    basePath: "/api/auth",
    plugins: [dash()],
    trustedOrigins,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
      usePlural: true,
    }),
    socialProviders: {
      ...(social.google && { google: social.google }),
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await onUserCreated?.({ id: user.id, name: user.name });
          },
        },
      },
    },
    session: {
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      cookiePrefix: "meeteora",
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

export const AUTH = Symbol("AUTH");
