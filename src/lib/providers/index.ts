import type { ProviderId, ProviderStatus } from '../types';
import { providerResting } from '../http';
import type { Provider } from './base';
import { inaturalist } from './inaturalist';
import { commons } from './commons';
import { openverse } from './openverse';
import { met, japansearch, smithsonian, bhl } from './museums';

/** To add a source: write an adapter implementing Provider and register it here. */
export const PROVIDERS: Provider[] = [inaturalist, commons, openverse, met, japansearch, smithsonian, bhl];
export const PROVIDER_BY_ID = Object.fromEntries(PROVIDERS.map((p) => [p.id, p])) as Record<ProviderId, Provider>;

export function providerOverview(): ProviderStatus[] {
  return PROVIDERS.map((p) => {
    if (!p.enabled()) return { id: p.id, name: p.name, state: 'disabled' as const, message: p.needsKey ? `set ${p.needsKey} to enable` : 'disabled' };
    const resting = providerResting(p.id);
    return resting ? { id: p.id, name: p.name, state: 'resting' as const, message: resting } : { id: p.id, name: p.name, state: 'ok' as const };
  });
}
export type { Provider, ProviderQuery } from './base';
