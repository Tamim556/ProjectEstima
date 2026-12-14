import type { Metadata } from 'next';
import { NewProject } from '@/components/projects/project-views';

export const metadata: Metadata = { title: 'New project' };

export default function Page() {
  return <NewProject />;
}
