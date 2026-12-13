import type { HostNetwork } from '../game/engine.ts';
import type { HostMessage, PlayerView } from '../game/types.ts';

/** Records everything the engine sends, per connection. */
export class FakeNetwork implements HostNetwork {
  readonly sent = new Map<string, HostMessage[]>();
  readonly disconnected: string[] = [];

  send(connId: string, message: HostMessage): void {
    const list = this.sent.get(connId) ?? [];
    list.push(message);
    this.sent.set(connId, list);
  }

  disconnect(connId: string): void {
    this.disconnected.push(connId);
  }

  messages(connId: string): HostMessage[] {
    return this.sent.get(connId) ?? [];
  }

  lastView(connId: string): PlayerView {
    const views = this.messages(connId).filter((m): m is Extract<HostMessage, { type: 'view' }> => m.type === 'view');
    const last = views.at(-1);
    if (!last) throw new Error(`No view sent to ${connId}`);
    return last.view;
  }

  last(connId: string): HostMessage | undefined {
    return this.messages(connId).at(-1);
  }
}
