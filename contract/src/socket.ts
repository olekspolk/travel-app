import { z } from 'zod';

/** What a client sends on the socket (docs/adr/0002-realtime-over-websocket.md). */
export const SocketRequestSchema = z.object({
  type: z.enum(['subscribe', 'unsubscribe']),
  channel: z.string().min(1),
});
export type SocketRequest = z.infer<typeof SocketRequestSchema>;

/** What the server sends: `data` is checked by the schema of the channel's kind. */
export const SocketMessageSchema = z.object({ channel: z.string(), data: z.unknown() });
export type SocketMessage = z.infer<typeof SocketMessageSchema>;
