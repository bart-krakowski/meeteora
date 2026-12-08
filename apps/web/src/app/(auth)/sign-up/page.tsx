import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { safeNext } from '@/lib/auth/safe-next';

export const metadata: Metadata = { title: 'Create account · Meeteora' };

export default async function SignUpPage({
  searchParams,
}: PageProps<'/sign-up'>) {
  const { next } = await searchParams;
  return <AuthForm mode="sign-up" next={safeNext(next)} />;
}
