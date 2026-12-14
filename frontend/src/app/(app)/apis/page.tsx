import type { Metadata } from 'next';
import { ApiCatalog } from '@/components/reports/lists';

export const metadata: Metadata = { title: 'API catalog' };

export default function Page() {
  return <ApiCatalog />;
}
