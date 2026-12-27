import { handler } from '@/lib/api';
import { related } from '@/lib/engine/engine';
export const dynamic = 'force-dynamic';
export const POST = handler(async (body) => {
  if (!body?.image?.id) return { branches: [], providers: [] };
  return related(body);
});
