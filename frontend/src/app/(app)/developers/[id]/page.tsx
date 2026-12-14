import { DeveloperProfile } from '@/components/developers/developer-views';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DeveloperProfile id={(await params).id} />;
}
