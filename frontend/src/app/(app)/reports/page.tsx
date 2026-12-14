import type { Metadata } from 'next';
import { ReportList } from '@/components/reports/lists';

export const metadata: Metadata = { title: 'Reports' };

export default function Page() {
  return <ReportList />;
}
