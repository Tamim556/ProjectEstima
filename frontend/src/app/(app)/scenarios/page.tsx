import type { Metadata } from 'next';
import { ScenarioPage } from '@/components/reports/lists';

export const metadata: Metadata = { title: 'Scenarios' };

export default function Page() {
  return <ScenarioPage />;
}
