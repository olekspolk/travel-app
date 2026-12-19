// The live-update socket, speaking the protocol of docs/adr/0002-realtime-over-websocket.md.
// Each todo becomes a test, then code, one at a time.

test.todo('sends market changes to clients subscribed to the channel');
test.todo('sends the same message to every client subscribed to a channel');
test.todo('stops sending a channel to a client that unsubscribed');
test.todo('ignores frames that break the protocol');
test.todo('sends a hold that is no longer active when a client subscribes to it');
