// Reference template: copy to src/storage/url-state.ts. Compress + base64url state into the URL hash.
function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeState(state: unknown): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(state));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeState<T>(encoded: string): Promise<T> {
  const json = await pipe(fromBase64Url(encoded), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(json)) as T; // validate the shape before trusting it
}

export async function writeHash(state: unknown): Promise<void> {
  history.replaceState(null, '', `#s=${await encodeState(state)}`);
}

export async function readHash<T>(): Promise<T | undefined> {
  const match = /^#s=(.+)$/.exec(location.hash);
  if (!match?.[1]) return undefined;
  try {
    return await decodeState<T>(match[1]);
  } catch {
    return undefined; // corrupt or hand-edited link
  }
}
