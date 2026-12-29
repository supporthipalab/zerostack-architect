// Reference template: copy to src/workers/protocol.ts and adapt message names to ADR-002.
// All messages carry a correlation `id`. No `any`.

export type WorkerRequest =
  | { type: 'process'; id: number; payload: { buffer: ArrayBuffer; options: ProcessOptions } }
  | { type: 'cancel'; id: number };

export type WorkerResponse =
  | { type: 'progress'; id: number; done: number; total: number }
  | { type: 'result'; id: number; payload: { buffer: ArrayBuffer; summary: string } }
  | { type: 'error'; id: number; message: string };

export interface ProcessOptions {
  level: number;
}

// Compile-time exhaustiveness helper: a `default` branch that calls this fails to compile if a case is missing.
export function assertNever(value: never): never {
  throw new Error(`Unhandled message: ${JSON.stringify(value)}`);
}
