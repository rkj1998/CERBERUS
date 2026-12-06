/* Synchronous HMAC-SHA256 URL ticket minter matching sidecar/apitickets.js (starnet-ticket-v1).
   Ensures EventSource (/api/channels/events) and /api/file links carry scoped, short-lived tickets
   instead of exposing the master API token in URLs. */

const DOMAIN = 'starnet-ticket-v1';
const KINDS: Record<string, { method: string; ttl: number }> = {
  file: { method: 'GET', ttl: 5 * 60 * 1000 },
  sse: { method: 'GET', ttl: 2 * 60 * 1000 },
  save: { method: 'POST', ttl: 2 * 60 * 1000 },
};

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(bytes: Uint8Array): Uint8Array {
  const len = bytes.length;
  const bitLenHi = Math.floor(len / 0x20000000);
  const bitLenLo = (len << 3) >>> 0;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[len] = 0x80;
  const n = padded.length;
  padded[n - 8] = (bitLenHi >>> 24) & 255;
  padded[n - 7] = (bitLenHi >>> 16) & 255;
  padded[n - 6] = (bitLenHi >>> 8) & 255;
  padded[n - 5] = bitLenHi & 255;
  padded[n - 4] = (bitLenLo >>> 24) & 255;
  padded[n - 3] = (bitLenLo >>> 16) & 255;
  padded[n - 2] = (bitLenLo >>> 8) & 255;
  padded[n - 1] = bitLenLo & 255;

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const W = new Uint32Array(64);

  for (let off = 0; off < n; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      W[i] = (padded[j] << 24) | (padded[j + 1] << 16) | (padded[j + 2] << 8) | padded[j + 3];
    }
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15];
      const b = W[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = H[i] >>> 24;
    out[i * 4 + 1] = (H[i] >>> 16) & 255;
    out[i * 4 + 2] = (H[i] >>> 8) & 255;
    out[i * 4 + 3] = H[i] & 255;
  }
  return out;
}

function hmacSha256(keyBytes: Uint8Array, msgBytes: Uint8Array): Uint8Array {
  const key = keyBytes.length > 64 ? sha256(keyBytes) : keyBytes;
  const k = new Uint8Array(64);
  k.set(key);
  const inner = new Uint8Array(64 + msgBytes.length);
  const outer = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i++) {
    inner[i] = k[i] ^ 0x36;
    outer[i] = k[i] ^ 0x5c;
  }
  inner.set(msgBytes, 64);
  outer.set(sha256(inner), 64);
  return sha256(outer);
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomHex(n: number): string {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < n; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
  return s;
}

export function getApiToken(): string {
  return String(window.__CERBERUS_API_TOKEN__ || window.__STARNET_API_TOKEN__ || '');
}

export function getApiBase(): string {
  return String(window.__CERBERUS_API__ || window.__STARNET_API__ || '');
}

function mintTicket(kind: keyof typeof KINDS, scope: string): string {
  const key = getApiToken();
  const cfg = KINDS[kind];
  if (!key || !cfg) return '';
  const enc = new TextEncoder();
  const exp = Math.floor(Date.now() + cfg.ttl);
  const nonce = randomHex(16);
  const msg = `${DOMAIN}\n${cfg.method}\n${scope}\n${exp}\n${nonce}`;
  const sig = b64url(hmacSha256(enc.encode(key), enc.encode(msg)));
  return `st1.${exp.toString(36)}.${nonce}.${sig}`;
}

export function buildSseUrl(cursor?: string): string {
  const t = mintTicket('sse', 'sse\n/api/channels/events');
  const params = new URLSearchParams();
  if (cursor) params.set('cursor', cursor);
  if (t) params.set('ticket', t);
  return `${getApiBase()}/api/channels/events?${params.toString()}`;
}

export function buildFileUrl(agentId: string, relPath: string): string {
  const agent = agentId || 'agent';
  const t = mintTicket('file', `file\n${agent}\n${relPath}`);
  const params = new URLSearchParams({ agent, path: relPath });
  if (t) params.set('ticket', t);
  return `${getApiBase()}/api/file?${params.toString()}`;
}
