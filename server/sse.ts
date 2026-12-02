import type { Response } from 'express';
import type { CompetitionMode, CompetitionSnapshot, DisplayEventRecord } from '../shared/types.js';

interface SseClient {
  id: number;
  mode: CompetitionMode;
  includePrivate: boolean;
  res: Response;
  heartbeatTimer: NodeJS.Timeout;
}

export class RealtimeHub {
  private clients = new Map<number, SseClient>();
  private nextId = 1;

  subscribe(
    mode: CompetitionMode,
    includePrivate: boolean,
    res: Response,
    initialSnapshot: CompetitionSnapshot,
  ): number {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const id = this.nextId++;

    const writeEvent = (eventName: string, data: unknown) => {
      try {
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch {
        this.unsubscribe(id);
      }
    };

    writeEvent('snapshot', initialSnapshot);

    const heartbeatTimer = setInterval(() => {
      try {
        res.write(`event: ping\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
      } catch {
        this.unsubscribe(id);
      }
    }, 15_000);

    this.clients.set(id, { id, mode, includePrivate, res, heartbeatTimer });

    res.on('close', () => {
      this.unsubscribe(id);
    });

    return id;
  }

  unsubscribe(id: number): void {
    const client = this.clients.get(id);
    if (!client) return;
    clearInterval(client.heartbeatTimer);
    this.clients.delete(id);
  }

  broadcast(
    mode: CompetitionMode,
    publicSnapshot: CompetitionSnapshot,
    privateSnapshot: CompetitionSnapshot,
    events: DisplayEventRecord[],
  ): void {
    for (const client of this.clients.values()) {
      if (client.mode !== mode) continue;
      const snap = client.includePrivate ? privateSnapshot : publicSnapshot;
      try {
        client.res.write(
          `event: update\ndata: ${JSON.stringify({ snapshot: snap, events })}\n\n`,
        );
      } catch {
        this.unsubscribe(client.id);
      }
    }
  }

  closeAll(): void {
    for (const id of [...this.clients.keys()]) {
      const client = this.clients.get(id);
      if (client) {
        clearInterval(client.heartbeatTimer);
        try {
          client.res.end();
        } catch {
          // ignore
        }
      }
      this.clients.delete(id);
    }
  }
}
