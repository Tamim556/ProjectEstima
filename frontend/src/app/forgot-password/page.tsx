import type { Metadata } from 'next';
import { ForgotScreen } from '@/components/layout/auth-screens';

export const metadata: Metadata = { title: 'Forgot password' };

export default function Page() {
  return <ForgotScreen />;
}
