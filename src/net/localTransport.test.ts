import { connectLocal, createLocalHost } from './localTransport.ts';
import { JoinError } from './types.ts';

// BroadcastChannel delivers asynchronously; wait for a condition.
async function until(check: () => boolean, timeoutMs = 1000): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
}

describe('local (BroadcastChannel) transport', () => {
  it('connects players and relays messages both ways', async () => {
    const host = await createLocalHost('123456');
    const connected: string[] = [];
    const received: unknown[] = [];
    host.onConnect((id) => connected.push(id));
    host.onMessage((_id, data) => received.push(data));

    const player = await connectLocal('123456');
    const playerReceived: unknown[] = [];
    player.onMessage((data) => playerReceived.push(data));
    await until(() => connected.length === 1);

    player.send({ type: 'pong', sentAt: 1 });
    await until(() => received.length === 1);
    expect(received[0]).toEqual({ type: 'pong', sentAt: 1 });

    host.send(connected[0] ?? '', { type: 'ping', sentAt: 2 });
    await until(() => playerReceived.length === 1);
    expect(playerReceived[0]).toEqual({ type: 'ping', sentAt: 2 });

    player.close();
    host.destroy();
  });

  it('reports disconnects to the host', async () => {
    const host = await createLocalHost('222222');
    const gone: string[] = [];
    host.onDisconnect((id) => gone.push(id));
    const player = await connectLocal('222222');
    player.close();
    await until(() => gone.length === 1);
    host.destroy();
  });

  it('closes the player when kicked or when the host leaves', async () => {
    const host = await createLocalHost('333333');
    let connId = '';
    host.onConnect((id) => (connId = id));
    const a = await connectLocal('333333');
    const b = await connectLocal('333333');
    let aClosed = false;
    let bClosed = false;
    a.onClose(() => (aClosed = true));
    b.onClose(() => (bClosed = true));
    await until(() => connId !== '');

    host.disconnect(connId);
    await until(() => aClosed || bClosed);
    host.destroy();
    await until(() => aClosed && bClosed);
  });

  it('rejects an unknown PIN', async () => {
    await expect(connectLocal('999999', 50)).rejects.toBeInstanceOf(JoinError);
  });
});
