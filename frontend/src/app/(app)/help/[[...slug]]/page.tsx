import { HelpView } from '@/components/help/help-view';

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  return <HelpView slug={(await params).slug?.[0] ?? 'overview'} />;
}
