import { handler } from '@/lib/api';
import { discover } from '@/lib/engine/engine';
export const dynamic = 'force-dynamic';
export const POST = handler((body) => discover(body));
