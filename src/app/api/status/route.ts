import { handler } from '@/lib/api';
import { providerOverview } from '@/lib/providers';
export const dynamic = 'force-dynamic';
export const GET = handler(async () => ({ providers: providerOverview() }));
