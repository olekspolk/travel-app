type Listener = (data: unknown) => void;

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
    send(channel: string, data: unknown): void {
      for (const listener of listeners.get(channel) ?? []) listener(data);
    },
  };
}
