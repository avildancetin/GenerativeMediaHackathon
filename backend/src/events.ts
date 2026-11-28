// In-process event bus feeding GET /api/events (Server-Sent Events).
// Every time the pipeline or staff change something, the dashboard and the mobile app are pushed
// the same objects the REST endpoints return, so neither has to poll.
import { EventEmitter } from 'node:events';
import type { ServerEvent } from './types.ts';

export interface Envelope {
  id: number;
  event: ServerEvent;
}

const bus = new EventEmitter();
bus.setMaxListeners(0); // one listener per connected client

// Short replay buffer so a client that reconnects (phone went to background, Wi-Fi blip) with
// the standard Last-Event-ID header gets what it missed.
const BUFFER_SIZE = 200;
const buffer: Envelope[] = [];
let seq = 0;

export function publish(event: ServerEvent) {
  const env: Envelope = { id: ++seq, event };
  buffer.push(env);
  if (buffer.length > BUFFER_SIZE) buffer.shift();
  bus.emit('event', env);
}

export function since(lastId: number): Envelope[] {
  return buffer.filter((e) => e.id > lastId);
}

export function subscribe(fn: (env: Envelope) => void): () => void {
  bus.on('event', fn);
  return () => bus.off('event', fn);
}

export const clientCount = () => bus.listenerCount('event');
