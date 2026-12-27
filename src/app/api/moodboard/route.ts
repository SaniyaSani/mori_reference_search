import { handler } from '@/lib/api';
import { moodboard } from '@/lib/engine/engine';
export const dynamic = 'force-dynamic';
export const POST = handler((body) => moodboard(body));
