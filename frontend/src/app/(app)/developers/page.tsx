import type { Metadata } from 'next';
import { DeveloperList } from '@/components/developers/developer-views';

export const metadata: Metadata = { title: 'Developers' };

export default function Page() {
  return <DeveloperList />;
}
