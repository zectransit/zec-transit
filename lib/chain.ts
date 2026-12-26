// Server-side readers for public Zcash data, with a small in-memory cache.
// Two independent sources: a public Zebra-backed explorer and the Blockchair API.
import * as Z from './zcash';

const EX = 'https://mainnet.zcashexplorer.app/api/v1';
const BC = 'https://api.blockchair.com/zcash';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; ZecTransit/1.0)', accept: 'application/json' };

type Entry = { at: number; v: unknown };
const mem = new Map<string, Entry>();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
  try {
    const v = await fn();
    if (mem.size > 800) mem.delete(mem.keys().next().value!);
    mem.set(key, { at: Date.now(), v });
    return v;
  } catch (e) {
    if (hit) return hit.v as T; // serve the last good answer rather than fail
    throw e;
  }
}
async function get(url: string): Promise<any> {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(9000), cache: 'no-store' });
  if (r.status === 404) throw new NotFound();
  if (!r.ok) throw new Error(`Source answered ${r.status}`);
  return r.json();
}
export class NotFound extends Error { constructor() { super('Not found on Zcash mainnet'); } }
const FOREVER = 365 * 86400_000;

export type Stats = {
  height: number; bestHash: string; lastBlockTime: number; difficulty: number; hashrate: number | null; price: number | null; priceChange24h: number | null;
  marketCap: number | null; blocks24h: number | null; tx24h: number | null; mempool: number | null; nodes: number | null; chainBytes: number | null;
  medianFeeZat: number | null; supplyZat: number | null; pools: { id: string; zat: number }[]; upgrades: { name: string; height: number; branch: string }[];
  sources: string[]; at: number;
};

export function stats(): Promise<Stats> {
  return cached('stats', 30_000, async () => {
    const [ex, bc] = await Promise.allSettled([get(`${EX}/blockchain-info`), get(`${BC}/stats`)]);
    const e = ex.status === 'fulfilled' ? ex.value : null, b = bc.status === 'fulfilled' ? bc.value?.data : null;
    if (!e && !b) throw new Error('Both data sources are unreachable right now');
    const height = Math.max(e?.blocks ?? 0, b?.best_block_height ?? 0);
    const fromBc = !e || (b && b.best_block_height >= e.blocks);
    return {
      height, bestHash: fromBc ? b.best_block_hash : e.bestblockhash,
      lastBlockTime: b ? Math.floor(Date.parse(b.best_block_time.replace(' ', 'T') + 'Z') / 1000) : 0,
      difficulty: e?.difficulty ?? b?.difficulty, hashrate: b ? Number(b.hashrate_24h) : null,
      price: b?.market_price_usd ?? null, priceChange24h: b?.market_price_usd_change_24h_percentage ?? null, marketCap: b?.market_cap_usd ?? null,
      blocks24h: b?.blocks_24h ?? null, tx24h: b?.transactions_24h ?? null, mempool: b?.mempool_transactions ?? null, nodes: b?.nodes ?? null,
      chainBytes: e?.size_on_disk ?? b?.blockchain_size ?? null, medianFeeZat: b?.median_transaction_fee_24h ?? null,
      supplyZat: e?.chainSupply?.chainValueZat ?? null,
      pools: (e?.valuePools ?? []).map((p: any) => ({ id: p.id, zat: p.chainValueZat })),
      upgrades: Object.entries(e?.upgrades ?? {}).map(([branch, u]: [string, any]) => ({ name: u.name, height: u.activationheight, branch })).sort((a, b) => a.height - b.height),
      sources: [e && 'zcashexplorer.app', b && 'blockchair.com'].filter(Boolean) as string[], at: Date.now(),
    };
  });
}

export const recentBlocks = () => cached('blocks', 12_000, async () => (await get(`${EX}/blocks`)).blocks as any[]);
export const mempool = () => cached('mempool', 10_000, () => get(`${EX}/mempool`));

const cleanId = (s: string) => { const v = s.trim().toLowerCase(); if (!/^(\d{1,8}|[0-9a-f]{64})$/.test(v)) throw new Error('Give a block height or a 64-character hash'); return v; };

export function block(id: string): Promise<any> {
  const k = cleanId(id);
  return cached(`block:${k}`, 20_000, async () => {
    const b = await get(`${EX}/block/${k}`);
    if (b.status === 'final') mem.set(`block:${k}`, { at: Date.now() + FOREVER, v: b });
    return b;
  });
}
export function tx(id: string): Promise<any> {
  const k = id.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(k)) throw new Error('A transaction ID is 64 hex characters');
  return cached(`tx:${k}`, 15_000, () => get(`${EX}/tx/${k}`));
}
export function address(a: string): Promise<any> {
  const info = Z.decodeAddress(a);
  if (!info.valid) throw new Error(info.error);
  if (info.privacy !== 'transparent' || info.kind?.startsWith('TEX')) throw new Error('Only transparent t-addresses have a public balance. Shielded balances are hidden by design.');
  return cached(`addr:${info.input}`, 20_000, () => get(`${EX}/address/${info.input}`));
}

/** Raw header bytes (140-byte header + Equihash solution) as hex, straight from the block. Immutable once buried. */
export function rawHeader(id: string): Promise<{ height: number | null; hex: string }> {
  const k = cleanId(id);
  return cached(`hdr:${k}`, FOREVER, async () => {
    const r = await get(`${BC}/raw/block/${k}`);
    const key = Object.keys(r.data ?? {})[0];
    const raw = key && r.data[key]?.raw_block;
    if (!raw) throw new NotFound();
    return { height: r.data[key]?.decoded_raw_block?.height ?? (/^\d+$/.test(k) ? Number(k) : null), hex: raw.slice(0, (140 + 3 + 1344) * 2) };
  });
}

/** Full server-side verification of one header: used by the MCP endpoint. */
export async function verifyHeader(id: string) {
  const [{ hex }, b] = await Promise.all([rawHeader(id), block(id).catch(() => null)]);
  const h = Z.parseHeader(Z.unhex(hex));
  const checks = Z.checkHeader(h, null, b ? { hash: b.hash } : {});
  if (b?.txids?.length) {
    const root = Z.merkleRoot(b.txids);
    checks.push({ id: 'merkle', label: 'Merkle root', ok: root === h.merkleRoot, detail: `${b.txids.length} transaction ID${b.txids.length > 1 ? 's' : ''} hashed back to the root in the header` });
  }
  return { height: b?.height ?? null, hash: h.hash, previous: h.prev, merkleRoot: h.merkleRoot, time: h.time, bits: h.bits.toString(16), valid: checks.every((c) => c.ok), checks };
}

/** Merkle path from a transaction to the header of the block that holds it. */
export async function txProof(txid: string) {
  const t = await tx(txid);
  if (!t.height) throw new Error('This transaction is not in a block yet');
  const b = await block(String(t.height));
  const index = b.txids.indexOf(t.txid);
  if (index < 0) throw new Error('The block does not list this transaction');
  const path = Z.merkleProof(b.txids, index);
  return { txid: t.txid, height: b.height, blockHash: b.hash, index, of: b.txids.length, path, merkleRoot: Z.merkleClimb(t.txid, path) };
}
