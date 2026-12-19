import { dash, sentinel } from "@better-auth/infra";
import { authSchema, type Database } from "@meeteora/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins/organization";

const INVITATION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface AuthOptions {
  db: Database;
  secret: string;
  baseURL: string;
  trustedOrigins: Array<string>;

  social?: {
    google?: OAuthCredentials;
  };
  onUserCreated?: (user: { id: string; name: string }) => Promise<void>;
  defaultOrganizationId?: (userId: string) => Promise<string | null>;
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
  defaultOrganizationId,
}: AuthOptions) {
  return betterAuth({
    appName: "Meeteora",
    secret,
    baseURL,
    basePath: "/api/auth",
    plugins: [
      organization({
        creatorRole: "owner",
        invitationExpiresIn: INVITATION_TTL_SECONDS,
        requireEmailVerificationOnInvitation: false,
        schema: {
          member: { modelName: "membership" },
        },
      }),
      dash(),
      sentinel({
        security: {
          credentialStuffing: { enabled: true, action: "challenge" },
          impossibleTravel: { enabled: true, action: "challenge" },
          botBlocking: { action: "challenge" },
          suspiciousIpBlocking: { action: "challenge" },
          velocity: { enabled: true, action: "challenge" },
          compromisedPassword: { enabled: true, action: "block" },
          emailValidation: {
            enabled: true,
            strictness: "medium",
            action: "block",
          },
        },
      }),
    ],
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
      session: {
        create: {
          before: async (session) => {
            const activeOrganizationId = await defaultOrganizationId?.(
              session.userId,
            );
            return activeOrganizationId
              ? { data: { ...session, activeOrganizationId } }
              : { data: session };
          },
        },
      },
    },
    session: {
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      cookiePrefix: "meeteora",
      database: {
        generateId: () => crypto.randomUUID(),
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

export const AUTH = Symbol("AUTH");
