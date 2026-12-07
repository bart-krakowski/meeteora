'use server';

import { ACTIVE_ORGANIZATION_COOKIE } from '@meeteora/contracts';
import { cookies } from 'next/headers';

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export async function switchOrganizationAction(organizationId: string) {
  (await cookies()).set(ACTIVE_ORGANIZATION_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ONE_YEAR_SECONDS,
  });
}

export async function clearOrganizationAction() {
  (await cookies()).delete(ACTIVE_ORGANIZATION_COOKIE);
}
