import { createDatabase } from '@meeteora/db';
import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import type { Pool } from 'pg';
import { TenantsController } from '../tenants/tenants.controller';
import { TenantsService } from '../tenants/tenants.service';
import { AUTH, createAuth, type OAuthCredentials } from './auth';
import { CONNECTION } from './connection';
import { SessionController } from './session.controller';

function credentials(
  config: ConfigService,
  prefix: string,
): OAuthCredentials | undefined {
  const clientId = config.get<string>(`${prefix}_CLIENT_ID`);
  const clientSecret = config.get<string>(`${prefix}_CLIENT_SECRET`);
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

export { CONNECTION };

const personalOrganizationLogger = new Logger('PersonalOrganization');

@Global()
@Module({
  providers: [
    {
      provide: CONNECTION,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createDatabase(config.getOrThrow<string>('DATABASE_URL')),
    },
    TenantsService,
    {
      provide: AUTH,
      inject: [ConfigService, CONNECTION, ModuleRef],
      useFactory: (
        config: ConfigService,
        { db }: ReturnType<typeof createDatabase>,
        moduleRef: ModuleRef,
      ) => {
        const webOrigin =
          config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
        return createAuth({
          db,
          secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
          baseURL: config.get<string>('BETTER_AUTH_URL') ?? webOrigin,
          trustedOrigins: [webOrigin],
          social: {
            google: credentials(config, 'GOOGLE'),
          },
          defaultOrganizationId: (userId) =>
            moduleRef
              .get(TenantsService, { strict: false })
              .defaultOrganizationId(userId),
          onUserCreated: async (user) => {
            await moduleRef
              .get(TenantsService, { strict: false })
              .ensurePersonal(user.id, user.name)
              .catch((error: unknown) =>
                personalOrganizationLogger.error(
                  `Deferring personal organization for user ${user.id} to first tenant resolve`,
                  error instanceof Error ? error.stack : String(error),
                ),
              );
          },
        });
      },
    },
  ],
  controllers: [SessionController, TenantsController],
  exports: [AUTH, CONNECTION, TenantsService],
})
export class AuthModule implements OnApplicationShutdown {
  @Inject(CONNECTION)
  private readonly connection: { pool: Pool };

  async onApplicationShutdown() {
    await this.connection.pool.end();
  }
}
