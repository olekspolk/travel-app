import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import type { Socket, SocketStatus } from '@/realtime';

const initialState: { status: SocketStatus } = { status: 'idle' };

/** Where the shared live connection stands, for screens that show it. */
export const connectionSlice = createSlice({
  name: 'connection',
  initialState,
  reducers: {
    statusChanged(state, action: PayloadAction<SocketStatus>) {
      state.status = action.payload;
    },
  },
  selectors: {
    selectConnectionStatus: (state) => state.status,
  },
});

export const { selectConnectionStatus } = connectionSlice.selectors;

/**
 * Keeps the store told of the socket's status. When the connection comes back after a drop,
 * queries made with `refetchOnReconnect` load again, since messages sent meanwhile are lost.
 */
export function followConnection(socket: Socket, dispatch: Parameters<typeof setupListeners>[0]) {
  setupListeners(dispatch, (send, { onOnline, onOffline }) => {
    let previous = socket.status;
    return socket.onStatusChange((status) => {
      send(connectionSlice.actions.statusChanged(status));
      if (status === 'reconnecting') send(onOffline());
      if (status === 'open' && previous === 'reconnecting') send(onOnline());
      previous = status;
    });
  });
}
