import type { Metadata } from 'next';
import { ProjectList } from '@/components/projects/project-views';

export const metadata: Metadata = { title: 'Projects' };

export default function Page() {
  return <ProjectList />;
}
