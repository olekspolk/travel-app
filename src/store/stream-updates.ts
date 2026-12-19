import type { Draft } from '@reduxjs/toolkit';

import { Socket } from '@/realtime';

type CacheLifecycle<Data> = {
  extra: unknown;
  cacheDataLoaded: Promise<unknown>;
  cacheEntryRemoved: Promise<void>;
  updateCachedData: (recipe: (draft: Draft<Data>) => void) => unknown;
};

type Stream<Data> = {
  channel: string;
  /** Applies one message to the cached data. `data` is untrusted: check it with a type guard and ignore what doesn't fit. */
  apply: (draft: Draft<Data>, data: unknown) => void;
};

/**
 * Keeps a query's cached data live. Call it from the endpoint's `onCacheEntryAdded`:
 * it listens to `channel` from the first cached response until the cache entry is removed.
 */
export async function streamUpdates<Data>(
  lifecycle: CacheLifecycle<Data>,
  stream: Stream<Data>,
): Promise<void> {
  // Rejects if the entry is removed before its first response; RTK Query expects and handles that.
  await lifecycle.cacheDataLoaded;
  const unsubscribe = socketFrom(lifecycle.extra).subscribe(stream.channel, (data) => {
    lifecycle.updateCachedData((draft) => {
      stream.apply(draft, data);
    });
  });
  await lifecycle.cacheEntryRemoved;
  unsubscribe();
}

function socketFrom(extra: unknown): Socket {
  if (
    typeof extra === 'object' &&
    extra !== null &&
    'socket' in extra &&
    extra.socket instanceof Socket
  ) {
    return extra.socket;
  }
  throw new Error('The store has no socket: create it with makeStore().');
}
