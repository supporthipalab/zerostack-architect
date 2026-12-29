// Reference template: copy to src/workers/client.ts. Promise-based, cancellable client for the typed protocol.
import type { ProcessOptions, WorkerRequest, WorkerResponse } from './protocol';

type ResultPayload = Extract<WorkerResponse, { type: 'result' }>['payload'];

interface Pending {
  resolve: (value: ResultPayload) => void;
  reject: (reason: Error) => void;
  onProgress?: (done: number, total: number) => void;
}

export class ProcessClient {
  private worker = new Worker(new URL('./process.worker.ts', import.meta.url), { type: 'module' });
  private pending = new Map<number, Pending>();
  private nextId = 1;

  constructor() {
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      switch (msg.type) {
        case 'progress':
          entry.onProgress?.(msg.done, msg.total);
          return;
        case 'result':
          this.pending.delete(msg.id);
          entry.resolve(msg.payload);
          return;
        case 'error':
          this.pending.delete(msg.id);
          entry.reject(new Error(msg.message));
          return;
      }
    };
    this.worker.onerror = (event) => {
      const error = new Error(event.message || 'Worker crashed');
      for (const entry of this.pending.values()) entry.reject(error);
      this.pending.clear();
    };
  }

  process(
    buffer: ArrayBuffer,
    options: ProcessOptions,
    opts: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
  ): Promise<ResultPayload> {
    const id = this.nextId++;
    return new Promise<ResultPayload>((resolve, reject) => {
      if (opts.signal?.aborted) return reject(new Error('cancelled'));
      this.pending.set(id, { resolve, reject, onProgress: opts.onProgress });
      opts.signal?.addEventListener('abort', () => this.send({ type: 'cancel', id }), { once: true });
      this.send({ type: 'process', id, payload: { buffer, options } }, [buffer]);
    });
  }

  dispose(): void {
    this.worker.terminate();
    for (const entry of this.pending.values()) entry.reject(new Error('disposed'));
    this.pending.clear();
  }

  private send(message: WorkerRequest, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }
}
