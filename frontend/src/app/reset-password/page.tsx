import { ResetScreen } from '@/components/layout/auth-screens';

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <ResetScreen token={(await searchParams).token ?? ''} />;
}
