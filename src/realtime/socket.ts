type Listener = (data: unknown) => void;

/**
 * Where the connection stands: `idle` while no subscription needs it, `connecting` to it the
 * first time, `open`, and `reconnecting` after a drop until it is open again.
 */
export type SocketStatus = 'idle' | 'connecting' | 'open' | 'reconnecting';

type StatusListener = (status: SocketStatus) => void;

type ServerMessage = { channel: string; data: unknown };

const FIRST_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 30_000;

/**
 * The app's one WebSocket connection, shared by every subscription. It opens
 * with the first subscription, closes when the last one ends, and reconnects
 * with exponential backoff after a drop, subscribing again to every channel.
 *
 * Protocol (docs/adr/0002-realtime-over-websocket.md): JSON text frames.
 * Client to server: `{ type: 'subscribe' | 'unsubscribe', channel }`.
 * Server to client: `{ channel, data }`. Other frames are ignored.
 */
export class Socket {
  readonly #url: string;
  readonly #listeners = new Map<string, Set<Listener>>();
  #connection: WebSocket | undefined;
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  #failedAttempts = 0;
  #status: SocketStatus = 'idle';
  readonly #statusListeners = new Set<StatusListener>();

  constructor(url: string) {
    this.#url = url;
  }

  get status(): SocketStatus {
    return this.#status;
  }

  /** Calls `listener` with each new status. Returns the function that stops it. */
  onStatusChange(listener: StatusListener): () => void {
    this.#statusListeners.add(listener);
    return () => {
      this.#statusListeners.delete(listener);
    };
  }

  /** Calls `listener` with the `data` of each message on `channel`. Returns the unsubscribe function. */
  subscribe(channel: string, listener: Listener): () => void {
    const listeners = this.#listeners.get(channel);
    if (listeners) {
      listeners.add(listener);
    } else {
      this.#listeners.set(channel, new Set([listener]));
      this.#joinChannel(channel);
    }
    return () => {
      this.#unsubscribe(channel, listener);
    };
  }

  #joinChannel(channel: string) {
    if (this.#isOpen()) {
      this.#send({ type: 'subscribe', channel });
    } else if (this.#connection === undefined && this.#retryTimer === undefined) {
      this.#setStatus('connecting');
      this.#connect();
    }
  }

  #unsubscribe(channel: string, listener: Listener) {
    const listeners = this.#listeners.get(channel);
    listeners?.delete(listener);
    if (listeners?.size !== 0) return;

    this.#listeners.delete(channel);
    if (this.#listeners.size === 0) {
      this.#disconnect();
    } else if (this.#isOpen()) {
      this.#send({ type: 'unsubscribe', channel });
    }
  }

  #connect() {
    this.#retryTimer = undefined;
    const connection = new WebSocket(this.#url);
    connection.onopen = () => {
      this.#failedAttempts = 0;
      this.#setStatus('open');
      for (const channel of this.#listeners.keys()) this.#send({ type: 'subscribe', channel });
    };
    connection.onmessage = (event) => {
      this.#deliver(event.data);
    };
    connection.onclose = () => {
      this.#connection = undefined;
      if (this.#status === 'open') this.#setStatus('reconnecting');
      this.#scheduleReconnect();
    };
    this.#connection = connection;
  }

  #scheduleReconnect() {
    const delay = Math.min(FIRST_RETRY_DELAY_MS * 2 ** this.#failedAttempts, MAX_RETRY_DELAY_MS);
    this.#failedAttempts += 1;
    this.#retryTimer = setTimeout(() => {
      this.#connect();
    }, delay);
  }

  #disconnect() {
    clearTimeout(this.#retryTimer);
    this.#retryTimer = undefined;
    this.#failedAttempts = 0;
    if (this.#connection) {
      this.#connection.onclose = null;
      this.#connection.close();
      this.#connection = undefined;
    }
    this.#setStatus('idle');
  }

  #setStatus(status: SocketStatus) {
    if (status === this.#status) return;
    this.#status = status;
    for (const listener of this.#statusListeners) listener(status);
  }

  #deliver(frame: unknown) {
    const message = parseServerMessage(frame);
    if (message === undefined) return;
    for (const listener of this.#listeners.get(message.channel) ?? []) listener(message.data);
  }

  #isOpen() {
    return this.#connection?.readyState === WebSocket.OPEN;
  }

  #send(message: { type: 'subscribe' | 'unsubscribe'; channel: string }) {
    this.#connection?.send(JSON.stringify(message));
  }
}

function parseServerMessage(frame: unknown): ServerMessage | undefined {
  const json = typeof frame === 'string' ? parseJson(frame) : undefined;
  return isServerMessage(json) ? json : undefined;
}

// A frame that isn't JSON breaks the protocol: there is nothing to deliver, so it is dropped.
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isServerMessage(value: unknown): value is ServerMessage {
  return (
    typeof value === 'object' &&
    value !== null &&
    'channel' in value &&
    typeof value.channel === 'string' &&
    'data' in value
  );
}
