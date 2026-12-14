import { ProjectDetail } from '@/components/projects/project-views';

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function Page({ params, searchParams }: Props) {
  return <ProjectDetail id={(await params).id} tab={(await searchParams).tab ?? 'overview'} />;
}
