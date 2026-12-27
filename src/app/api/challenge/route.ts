import { handler } from '@/lib/api';
import { challenge } from '@/lib/engine/engine';
export const dynamic = 'force-dynamic';
export const GET = handler(async (q) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.date ?? '') ? q.date : new Date().toISOString().slice(0, 10);
  return challenge(date);
});
