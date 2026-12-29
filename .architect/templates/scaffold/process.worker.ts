// Reference template: copy to src/workers/process.worker.ts.
/// <reference lib="webworker" />
import { assertNever, type WorkerRequest, type WorkerResponse } from './protocol';
// import { heavyWork } from '../core/heavy-work'; // pure logic lives in src/core

const cancelled = new Set<number>();

function post(message: WorkerResponse, transfer: Transferable[] = []): void {
  self.postMessage(message, transfer);
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  switch (msg.type) {
    case 'cancel':
      cancelled.add(msg.id);
      return;
    case 'process': {
      try {
        const bytes = new Uint8Array(msg.payload.buffer);
        const total = bytes.length;
        const chunk = 1 << 20;
        for (let offset = 0; offset < total; offset += chunk) {
          if (cancelled.has(msg.id)) {
            cancelled.delete(msg.id);
            post({ type: 'error', id: msg.id, message: 'cancelled' });
            return;
          }
          // heavyWork(bytes.subarray(offset, offset + chunk), msg.payload.options);
          post({ type: 'progress', id: msg.id, done: Math.min(offset + chunk, total), total });
          await new Promise((resolve) => setTimeout(resolve, 0)); // let `cancel` messages in
        }
        post(
          { type: 'result', id: msg.id, payload: { buffer: bytes.buffer, summary: `${total} bytes` } },
          [bytes.buffer],
        );
      } catch (err) {
        post({ type: 'error', id: msg.id, message: err instanceof Error ? err.message : String(err) });
      }
      return;
    }
    default:
      return assertNever(msg);
  }
};
