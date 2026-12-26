// Pure Zcash helpers shared by the browser tools, the API routes and the MCP endpoint.
// Nothing here touches the network.
import { sha256 } from '@noble/hashes/sha256';
import { blake2b } from '@noble/hashes/blake2b';
import { bech32, bech32m, createBase58check, base64urlnopad } from '@scure/base';

export const ZAT = 100_000_000;
const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: true });

export const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export function unhex(s: string): Uint8Array {
  const c = s.trim().toLowerCase().replace(/^0x/, '');
  if (c.length % 2 || /[^0-9a-f]/.test(c)) throw new Error('Not valid hex');
  const o = new Uint8Array(c.length / 2);
  for (let i = 0; i < o.length; i++) o[i] = parseInt(c.substr(i * 2, 2), 16);
  return o;
}
const rev = (b: Uint8Array) => Uint8Array.from(b).reverse();
export const sha256d = (b: Uint8Array) => sha256(sha256(b));
const le32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n >>> 0, true); return b; };
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

/* ───────────── Block headers ───────────── */

export type Header = {
  version: number; prev: string; merkleRoot: string; commitments: string; time: number; bits: number;
  nonce: string; solution: Uint8Array; hash: string; pow: Uint8Array; raw: Uint8Array;
};

/** Parses the header at the start of a raw block (or a raw header): 140 bytes, then the Equihash solution. */
export function parseHeader(raw: Uint8Array): Header {
  if (raw.length < 143) throw new Error('Too short to be a Zcash block header');
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  let p = 140, len = raw[p++];
  if (len === 0xfd) { len = dv.getUint16(p, true); p += 2; } else if (len > 0xfd) throw new Error('Unexpected solution size');
  if (raw.length < p + len) throw new Error('Header is cut short: the solution is incomplete');
  const full = raw.subarray(0, p + len);
  return {
    version: dv.getInt32(0, true),
    prev: hex(rev(raw.subarray(4, 36))),
    merkleRoot: hex(rev(raw.subarray(36, 68))),
    commitments: hex(rev(raw.subarray(68, 100))),
    time: dv.getUint32(100, true),
    bits: dv.getUint32(104, true),
    nonce: hex(rev(raw.subarray(108, 140))),
    solution: raw.subarray(p, p + len),
    pow: raw.subarray(0, 140),
    hash: hex(rev(sha256d(full))),
    raw: full,
  };
}

export function bitsToTarget(bits: number): bigint {
  const exp = bits >>> 24, mant = BigInt(bits & 0x007fffff);
  return exp <= 3 ? mant >> BigInt(8 * (3 - exp)) : mant << BigInt(8 * (exp - 3));
}
const POW_LIMIT = (1n << 243n) - 1n;
export const targetToDifficulty = (t: bigint) => (t === 0n ? 0 : Number((POW_LIMIT * 1000n) / t) / 1000);

/** Equihash (n, k) verification: Zcash mainnet uses (200, 9). Runs 512 BLAKE2b hashes. */
export function equihashVerify(pow: Uint8Array, solution: Uint8Array, n = 200, k = 9): { ok: boolean; reason?: string } {
  const cbl = n / (k + 1), count = 1 << k, ib = cbl + 1, hl = n / 8;
  if (solution.length !== (count * ib) / 8) return { ok: false, reason: `Solution is ${solution.length} bytes, expected ${(count * ib) / 8}` };
  const idx = new Uint32Array(count);
  let acc = 0, bits = 0, j = 0;
  for (const byte of solution) {
    acc = ((acc << 8) | byte) >>> 0; bits += 8;
    if (bits >= ib) { bits -= ib; idx[j++] = (acc >>> bits) & ((1 << ib) - 1); acc &= (1 << bits) - 1; }
  }
  if (new Set(idx).size !== count) return { ok: false, reason: 'The solution repeats an index' };
  const personalization = cat(te.encode('ZcashPoW'), le32(n), le32(k));
  const perHash = Math.floor(512 / n), cache = new Map<number, Uint8Array>();
  let rows: { h: Uint8Array; first: number }[] = [];
  for (const i of idx) {
    const g = Math.floor(i / perHash);
    let d = cache.get(g);
    if (!d) { d = blake2b(cat(pow, le32(g)), { dkLen: perHash * hl, personalization }); cache.set(g, d); }
    rows.push({ h: d.slice((i % perHash) * hl, (i % perHash) * hl + hl), first: i });
  }
  for (let level = 1; level <= k; level++) {
    const need = level === k ? n : cbl * level, next: typeof rows = [];
    for (let i = 0; i < rows.length; i += 2) {
      const a = rows[i], b = rows[i + 1];
      if (a.first >= b.first) return { ok: false, reason: `Indices are out of order at round ${level}` };
      const x = new Uint8Array(hl);
      for (let q = 0; q < hl; q++) x[q] = a.h[q] ^ b.h[q];
      for (let bit = 0; bit < need; bit += 8) {
        const mask = need - bit >= 8 ? 0xff : (0xff << (8 - (need - bit))) & 0xff;
        if (x[bit >> 3] & mask) return { ok: false, reason: `No ${need}-bit collision at round ${level}` };
      }
      next.push({ h: x, first: a.first });
    }
    rows = next;
  }
  return { ok: true };
}

export type HeaderCheck = { id: string; label: string; ok: boolean; detail: string };

/** Every check a header can pass on its own, plus linkage to the header before it when given. */
export function checkHeader(h: Header, prev?: { hash: string; time: number } | null, expect?: { hash?: string }): HeaderCheck[] {
  const out: HeaderCheck[] = [];
  const target = bitsToTarget(h.bits), value = BigInt('0x' + h.hash);
  if (expect?.hash) out.push({ id: 'hash', label: 'Hash recomputed', ok: expect.hash === h.hash, detail: expect.hash === h.hash ? 'Double SHA-256 of the header gives the hash the network reports' : `Recomputed ${h.hash.slice(0, 16)}…, source said ${expect.hash.slice(0, 16)}…` });
  out.push({ id: 'target', label: 'Hash under target', ok: value <= target && target <= POW_LIMIT, detail: `Difficulty ${targetToDifficulty(target).toLocaleString('en-US', { maximumFractionDigits: 0 })}, bits ${h.bits.toString(16)}` });
  const eq = equihashVerify(h.pow, h.solution);
  out.push({ id: 'equihash', label: 'Equihash solution', ok: eq.ok, detail: eq.ok ? '512 indices, 9 rounds of collisions, all valid (200,9)' : eq.reason! });
  if (prev) {
    out.push({ id: 'link', label: 'Links to previous', ok: prev.hash === h.prev, detail: prev.hash === h.prev ? 'Previous-hash field matches the header verified before it' : 'Previous-hash field does not match' });
    out.push({ id: 'time', label: 'Timestamp', ok: h.time > prev.time - 7200, detail: `${h.time - prev.time >= 0 ? '+' : ''}${h.time - prev.time}s after the previous block` });
  }
  return out;
}

/* ───────────── Merkle tree of transaction ids ───────────── */

export function merkleRoot(txids: string[]): string {
  if (!txids.length) throw new Error('A block has at least one transaction');
  let row: Uint8Array[] = txids.map((t) => rev(unhex(t)));
  while (row.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < row.length; i += 2) next.push(sha256d(cat(row[i], row[i + 1] ?? row[i])));
    row = next;
  }
  return hex(rev(row[0]));
}
export type MerkleStep = { hash: string; side: 'left' | 'right' };
export function merkleProof(txids: string[], index: number): MerkleStep[] {
  let row: Uint8Array[] = txids.map((t) => rev(unhex(t))), i = index;
  const steps: MerkleStep[] = [];
  while (row.length > 1) {
    const sib = i % 2 ? row[i - 1] : row[i + 1] ?? row[i];
    steps.push({ hash: hex(rev(sib)), side: i % 2 ? 'left' : 'right' });
    const next: Uint8Array[] = [];
    for (let q = 0; q < row.length; q += 2) next.push(sha256d(cat(row[q], row[q + 1] ?? row[q])));
    row = next; i = i >> 1;
  }
  return steps;
}
export function merkleClimb(txid: string, steps: MerkleStep[]): string {
  let cur: Uint8Array = rev(unhex(txid));
  for (const s of steps) { const o = rev(unhex(s.hash)); cur = sha256d(s.side === 'left' ? cat(o, cur) : cat(cur, o)); }
  return hex(rev(cur));
}

/* ───────────── Addresses ───────────── */

const b58c = createBase58check(sha256);
const f4H = (i: number, u: Uint8Array, len: number) => blake2b(u, { dkLen: len, personalization: cat(te.encode('UA_F4Jumble_H'), Uint8Array.of(i, 0, 0)) });
function f4G(i: number, u: Uint8Array, len: number) {
  const parts: Uint8Array[] = [];
  for (let j = 0; j * 64 < len; j++) parts.push(blake2b(u, { dkLen: 64, personalization: cat(te.encode('UA_F4Jumble_G'), Uint8Array.of(i, j & 255, j >> 8)) }));
  return cat(...parts).subarray(0, len);
}
const xor = (a: Uint8Array, b: Uint8Array) => a.map((v, i) => v ^ b[i]);
export function f4jumble(m: Uint8Array): Uint8Array {
  const l = Math.min(64, m.length >> 1), a = m.subarray(0, l), b = m.subarray(l);
  const x = xor(b, f4G(0, a, b.length)), y = xor(a, f4H(0, x, l)), d = xor(x, f4G(1, y, b.length)), c = xor(y, f4H(1, d, l));
  return cat(c, d);
}
export function f4jumbleInv(m: Uint8Array): Uint8Array {
  const l = Math.min(64, m.length >> 1), c = m.subarray(0, l), d = m.subarray(l);
  const y = xor(c, f4H(1, d, l)), x = xor(d, f4G(1, y, d.length)), a = xor(y, f4H(0, x, l)), b = xor(x, f4G(0, a, d.length));
  return cat(a, b);
}

export type Receiver = { type: string; pool: 'transparent' | 'shielded' | 'unknown'; data: string };
export type AddressInfo = {
  valid: boolean; input: string; kind?: string; network?: 'mainnet' | 'testnet';
  privacy?: 'shielded' | 'transparent' | 'both'; receivers?: Receiver[]; note?: string; error?: string;
};
const RECEIVER: Record<number, [string, Receiver['pool'], number]> = {
  0: ['Transparent P2PKH', 'transparent', 20], 1: ['Transparent P2SH', 'transparent', 20],
  2: ['Sapling', 'shielded', 43], 3: ['Orchard', 'shielded', 43],
};

export function decodeAddress(input: string): AddressInfo {
  const s = input.trim();
  const fail = (error: string): AddressInfo => ({ valid: false, input: s, error });
  if (!s) return fail('Paste an address first');
  const lower = s.toLowerCase();
  try {
    if (/^(u1|utest1)/.test(lower)) {
      const { prefix, words } = bech32m.decode(lower as `${string}1${string}`, 2000);
      const raw = f4jumbleInv(bech32m.fromWords(words));
      if (raw.length < 48) return fail('Unified address is too short');
      const pad = raw.subarray(raw.length - 16), want = new Uint8Array(16); want.set(te.encode(prefix));
      if (hex(pad) !== hex(want)) return fail('Unified address padding is wrong: a character was changed or lost');
      const receivers: Receiver[] = [];
      let p = 0; const body = raw.subarray(0, raw.length - 16);
      const cs = () => { const f = body[p++]; if (f < 0xfd) return f; if (f === 0xfd) { const v = body[p] | (body[p + 1] << 8); p += 2; return v; } throw new Error('Unsupported size'); };
      let last = -1;
      while (p < body.length) {
        const t = cs(), l = cs();
        if (p + l > body.length) return fail('Unified address ends in the middle of a receiver');
        if (t <= last) return fail('Receivers are not in ascending order');
        last = t;
        const r = RECEIVER[t];
        if (r && r[2] !== l) return fail(`${r[0]} receiver has the wrong length`);
        receivers.push({ type: r ? r[0] : `Unknown receiver type ${t}`, pool: r ? r[1] : 'unknown', data: hex(body.subarray(p, p + l)) });
        p += l;
      }
      if (!receivers.some((r) => r.pool === 'shielded' || r.pool === 'unknown')) return fail('A unified address must hold at least one shielded receiver');
      const hasT = receivers.some((r) => r.pool === 'transparent');
      return {
        valid: true, input: s, kind: 'Unified address', network: prefix === 'u' ? 'mainnet' : 'testnet', privacy: hasT ? 'both' : 'shielded', receivers,
        note: hasT ? 'Holds a shielded and a transparent receiver. A wallet picks the most private one it supports; a payment to the transparent receiver is public.' : 'Every receiver inside is shielded: sender, receiver and amount stay hidden.',
      };
    }
    if (/^(zs1|ztestsapling1)/.test(lower)) {
      const { prefix, words } = bech32.decode(lower as `${string}1${string}`, 200);
      const data = bech32.fromWords(words);
      if (data.length !== 43) return fail('Sapling address has the wrong length');
      return { valid: true, input: s, kind: 'Sapling address', network: prefix === 'zs' ? 'mainnet' : 'testnet', privacy: 'shielded', receivers: [{ type: 'Sapling', pool: 'shielded', data: hex(data) }], note: 'Shielded: sender, receiver, amount and memo are encrypted on chain.' };
    }
    if (/^(tex1|textest1)/.test(lower)) {
      const { prefix, words } = bech32m.decode(lower as `${string}1${string}`, 200);
      const data = bech32m.fromWords(words);
      if (data.length !== 20) return fail('TEX address has the wrong length');
      return { valid: true, input: s, kind: 'TEX address (ZIP 320)', network: prefix === 'tex' ? 'mainnet' : 'testnet', privacy: 'transparent', receivers: [{ type: 'Transparent P2PKH', pool: 'transparent', data: hex(data) }], note: 'Transparent, and it only accepts funds coming from a transparent address. Exchanges use it.' };
    }
    const raw = b58c.decode(s), pre = (raw[0] << 8) | raw[1], body = raw.subarray(2);
    const T: Record<number, [string, 'mainnet' | 'testnet', string]> = {
      0x1cb8: ['Transparent address (P2PKH)', 'mainnet', 'Transparent P2PKH'], 0x1cbd: ['Transparent address (P2SH)', 'mainnet', 'Transparent P2SH'],
      0x1d25: ['Transparent address (P2PKH)', 'testnet', 'Transparent P2PKH'], 0x1cba: ['Transparent address (P2SH)', 'testnet', 'Transparent P2SH'],
    };
    if (T[pre] && body.length === 20) return { valid: true, input: s, kind: T[pre][0], network: T[pre][1], privacy: 'transparent', receivers: [{ type: T[pre][2], pool: 'transparent', data: hex(body) }], note: 'Transparent: the address, every payment and the balance are public, like Bitcoin.' };
    if ((pre === 0x169a || pre === 0x16b6) && body.length === 64) return { valid: true, input: s, kind: 'Sprout address (legacy)', network: pre === 0x169a ? 'mainnet' : 'testnet', privacy: 'shielded', receivers: [{ type: 'Sprout', pool: 'shielded', data: hex(body) }], note: 'Shielded, but from the first Zcash pool. New funds can no longer enter Sprout; move what is left to a newer pool.' };
    return fail('The checksum is right but this is not a Zcash address prefix');
  } catch (e) {
    return fail(/checksum|Invalid/i.test(String(e)) ? 'Checksum failed: a character is wrong or missing' : 'Not a Zcash address');
  }
}

/** Builds a unified address from receivers (used by the tests to round-trip the decoder). */
export function encodeUnified(receivers: { type: number; data: Uint8Array }[], hrp = 'u'): string {
  const pad = new Uint8Array(16); pad.set(te.encode(hrp));
  const body = cat(...receivers.map((r) => cat(Uint8Array.of(r.type, r.data.length), r.data)), pad);
  return bech32m.encode(hrp, bech32m.toWords(f4jumble(body)), 2000);
}

/* ───────────── Fees (ZIP 317) ───────────── */

export type FeeInput = { tIn?: number; tOut?: number; saplingSpends?: number; saplingOutputs?: number; orchardActions?: number; sproutJoinSplits?: number };
export function zip317(i: FeeInput) {
  const n = (v?: number) => Math.max(0, Math.floor(Number(v) || 0));
  const transparent = Math.max(n(i.tIn), n(i.tOut)); // one 150-byte input or one 34-byte output per action
  const sapling = Math.max(n(i.saplingSpends), n(i.saplingOutputs));
  const logical = transparent + 2 * n(i.sproutJoinSplits) + sapling + n(i.orchardActions);
  const actions = Math.max(2, logical);
  return { logicalActions: logical, chargedActions: actions, feeZat: 5000 * actions, graceApplied: logical < 2, parts: { transparent, sapling, orchard: n(i.orchardActions), sprout: 2 * n(i.sproutJoinSplits) } };
}

/* ───────────── Amounts ───────────── */

export function zecToZat(v: string | number): bigint {
  const s = String(v).trim();
  if (!/^\d*(\.\d{0,8})?$/.test(s) || s === '' || s === '.') throw new Error('Amounts use digits and at most 8 decimals');
  const [a, b = ''] = s.split('.');
  return BigInt(a || '0') * 100_000_000n + BigInt(b.padEnd(8, '0'));
}
export function zatToZec(z: bigint | number): string {
  const v = BigInt(Math.round(Number(z))), neg = v < 0n, a = neg ? -v : v;
  const f = (a % 100_000_000n).toString().padStart(8, '0').replace(/0+$/, '');
  return (neg ? '-' : '') + (a / 100_000_000n).toString() + (f ? '.' + f : '');
}

/* ───────────── Memos and payment requests (ZIP 321) ───────────── */

export function memoEncode(text: string) {
  const bytes = te.encode(text);
  const padded = new Uint8Array(512); padded.set(bytes.subarray(0, 512));
  return { bytes: bytes.length, left: 512 - bytes.length, fits: bytes.length <= 512, hex: hex(padded), base64url: base64urlnopad.encode(bytes.subarray(0, 512)) };
}
export function memoDecode(input: string): string {
  const s = input.trim();
  let b: Uint8Array;
  if (/^(0x)?[0-9a-fA-F]+$/.test(s) && s.replace(/^0x/, '').length % 2 === 0) b = unhex(s);
  else b = base64urlnopad.decode(s.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'));
  if (b.length > 512) throw new Error('A memo holds at most 512 bytes');
  if (b[0] === 0xf6 && b.slice(1).every((x) => x === 0)) return '';
  if (b[0] > 0xf4) throw new Error('This memo holds binary data, not text');
  let end = b.length; while (end > 0 && b[end - 1] === 0) end--;
  return td.decode(b.subarray(0, end));
}

export type Payment = { address: string; amount?: string; memo?: string; label?: string; message?: string };
const q = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export function zip321Build(payments: Payment[]): string {
  if (!payments.length) throw new Error('Add at least one recipient');
  const parts: string[] = [];
  payments.forEach((p, i) => {
    const info = decodeAddress(p.address);
    if (!info.valid) throw new Error(`Recipient ${i + 1}: ${info.error}`);
    if (p.memo && info.privacy === 'transparent') throw new Error(`Recipient ${i + 1}: a transparent address cannot receive a memo`);
    const sfx = payments.length > 1 && i > 0 ? `.${i}` : '';
    if (i > 0 || payments.length > 1) parts.push(`address${sfx}=${p.address.trim()}`);
    if (p.amount) parts.push(`amount${sfx}=${zatToZec(zecToZat(p.amount))}`);
    if (p.memo) { const m = memoEncode(p.memo); if (!m.fits) throw new Error(`Recipient ${i + 1}: memo is over 512 bytes`); parts.push(`memo${sfx}=${m.base64url}`); }
    if (p.label) parts.push(`label${sfx}=${q(p.label)}`);
    if (p.message) parts.push(`message${sfx}=${q(p.message)}`);
  });
  return payments.length === 1 ? `zcash:${payments[0].address.trim()}${parts.length ? '?' + parts.join('&') : ''}` : `zcash:?${parts.join('&')}`;
}
export function zip321Parse(uri: string): { payments: (Payment & { info: AddressInfo })[]; totalZec: string } {
  const s = uri.trim();
  if (!/^zcash:/i.test(s)) throw new Error('A payment request starts with zcash:');
  const [head, query = ''] = s.slice(6).split('?');
  const map = new Map<number, Payment>();
  const at = (i: number) => { if (!map.has(i)) map.set(i, { address: '' }); return map.get(i)!; };
  if (head) at(0).address = decodeURIComponent(head);
  for (const kv of query.split('&').filter(Boolean)) {
    const eq = kv.indexOf('='); if (eq < 0) throw new Error(`"${kv}" has no value`);
    const [name, idx = '0'] = kv.slice(0, eq).split('.'), val = decodeURIComponent(kv.slice(eq + 1)), p = at(Number(idx));
    if (name === 'address') p.address = val;
    else if (name === 'amount') p.amount = zatToZec(zecToZat(val));
    else if (name === 'memo') p.memo = memoDecode(val);
    else if (name === 'label') p.label = val;
    else if (name === 'message') p.message = val;
    else if (name.startsWith('req-')) throw new Error(`This request needs "${name}", which is not supported here`);
  }
  const payments = [...map.entries()].sort((a, b) => a[0] - b[0]).map(([, p]) => ({ ...p, info: decodeAddress(p.address) }));
  if (!payments.length || payments.some((p) => !p.address)) throw new Error('A recipient has no address');
  const total = payments.reduce((n, p) => n + (p.amount ? zecToZat(p.amount) : 0n), 0n);
  return { payments, totalZec: zatToZec(total) };
}

/* ───────────── Issuance ───────────── */

export const RULES = {
  slowStartInterval: 20_000, slowStartShift: 10_000, blossom: 653_600, preBlossomHalving: 840_000, postBlossomHalving: 1_680_000,
  /** Height where the block interval went from 75 s to 25 s and the subsidy was divided by three (read from mainnet). */
  fast: 3_543_405, fastRatio: 3, maxSupplyZat: 21_000_000 * ZAT,
};
export function spacingAt(h: number) { return h < RULES.blossom ? 150 : h < RULES.fast ? 75 : 25; }
function scaled(h: number) {
  const a = (RULES.blossom - RULES.slowStartShift) * 2;
  return h < RULES.fast ? a + (h - RULES.blossom) : (a + (RULES.fast - RULES.blossom)) * RULES.fastRatio + (h - RULES.fast);
}
export function halvingIndex(h: number): number {
  if (h < RULES.slowStartShift) return 0;
  if (h < RULES.blossom) return Math.floor((h - RULES.slowStartShift) / RULES.preBlossomHalving);
  return Math.floor(scaled(h) / (RULES.postBlossomHalving * (h < RULES.fast ? 1 : RULES.fastRatio)));
}
/** Block subsidy in zatoshis, by the consensus formula extended with the same scaling rule Blossom used. */
export function subsidyZat(h: number): number {
  const max = 12.5 * ZAT;
  if (h < 1) return 0;
  if (h < RULES.slowStartInterval / 2) return Math.floor((max / RULES.slowStartInterval) * h);
  if (h < RULES.slowStartInterval) return Math.floor((max / RULES.slowStartInterval) * (h + 1));
  const div = h < RULES.blossom ? 1 : h < RULES.fast ? 2 : 2 * RULES.fastRatio, n = halvingIndex(h);
  return n >= 64 ? 0 : Math.floor(max / (div * 2 ** n));
}
export function nextHalving(h: number) {
  const interval = RULES.postBlossomHalving * RULES.fastRatio, idx = halvingIndex(h);
  const height = h < RULES.fast ? NaN : h + ((idx + 1) * interval - scaled(h));
  return { index: idx + 1, height, blocksLeft: height - h, secondsLeft: (height - h) * spacingAt(h), subsidyNow: subsidyZat(h), subsidyAfter: subsidyZat(height) };
}

/* ───────────── Height and time ───────────── */

/** Real block times read from mainnet, used as fixed points. The live tip is added at run time. */
export const ANCHORS: [number, number][] = [
  [0, 1477641360], [347500, 1529977051], [419200, 1540779337], [653600, 1576101005], [903000, 1594896968], [1046400, 1605702856],
  [1687104, 1654019405], [2726400, 1732359779], [3146400, 1764014202], [3364600, 1780459388], [3428143, 1785247643], [3543405, 1793932442], [3685000, 1797478390],
];
export function heightToTime(h: number, tip: [number, number]): number {
  const a = [...ANCHORS.filter(([x]) => x < tip[0]), tip];
  if (h >= tip[0]) return tip[1] + (h - tip[0]) * spacingAt(tip[0]);
  for (let i = a.length - 1; i > 0; i--) if (h >= a[i - 1][0]) { const [h0, t0] = a[i - 1], [h1, t1] = a[i]; return Math.round(t0 + ((h - h0) / (h1 - h0)) * (t1 - t0)); }
  return a[0][1];
}
export function timeToHeight(t: number, tip: [number, number]): number {
  const a = [...ANCHORS.filter(([x]) => x < tip[0]), tip];
  if (t >= tip[1]) return tip[0] + Math.round((t - tip[1]) / spacingAt(tip[0]));
  for (let i = a.length - 1; i > 0; i--) if (t >= a[i - 1][1]) { const [h0, t0] = a[i - 1], [h1, t1] = a[i]; return Math.round(h0 + ((t - t0) / (t1 - t0)) * (h1 - h0)); }
  return 0;
}

/* ───────────── Mining ───────────── */

export function miningEstimate(i: { hashrate: number; networkHashrate: number; subsidyZat: number; minerShare: number; price: number; poolFeePct?: number; watts?: number; kwhPrice?: number; spacing: number }) {
  const share = i.networkHashrate > 0 ? i.hashrate / i.networkHashrate : 0, blocksDay = 86400 / i.spacing;
  const zecDay = share * blocksDay * (i.subsidyZat / ZAT) * i.minerShare * (1 - (i.poolFeePct ?? 0) / 100);
  const powerDay = (((i.watts ?? 0) * 24) / 1000) * (i.kwhPrice ?? 0);
  return { share, zecDay, usdDay: zecDay * i.price, powerUsdDay: powerDay, netUsdDay: zecDay * i.price - powerDay, daysPerBlock: share > 0 ? 1 / (share * blocksDay) : Infinity };
}
