import type { Metadata } from 'next';
import { LoginScreen } from '@/components/layout/auth-screens';

export const metadata: Metadata = { title: 'Sign in' };

export default function Page() {
  return <LoginScreen />;
}
