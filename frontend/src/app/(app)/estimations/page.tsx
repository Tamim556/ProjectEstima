import type { Metadata } from 'next';
import { EstimationList } from '@/components/reports/lists';

export const metadata: Metadata = { title: 'Estimations' };

export default function Page() {
  return <EstimationList />;
}
