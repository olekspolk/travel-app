type Listener = (data: unknown) => void;

/** The offer id an `offer:<offerId>:<currency>` channel names. */
export function offerIdOfChannel(channel: string): string | undefined {
  const [kind, offerId] = channel.split(':');
  return kind === 'offer' ? offerId : undefined;
}

/** Who listens to which channel. A channel name is a string such as `search:<id>`. */
export function createChannels() {
  const listeners = new Map<string, Set<Listener>>();
  return {
    on(channel: string, listener: Listener): () => void {
      const set = listeners.get(channel) ?? new Set();
      set.add(listener);
      listeners.set(channel, set);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(channel);
      };
    },
    /** Whether anyone listens: data nobody receives needn't be built. */
    has(channel: string): boolean {
      return listeners.has(channel);
    },
    send(channel: string, data: unknown): void {
      for (const listener of listeners.get(channel) ?? []) listener(data);
    },
  };
}
