import { Wizard } from '@/components/projects/project-views';

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}

export default async function Page({ params, searchParams }: Props) {
  const step = Math.min(7, Math.max(1, Number((await searchParams).step) || 1));
  return <Wizard id={(await params).id} step={step} />;
}
