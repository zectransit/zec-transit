import { NextResponse } from 'next/server';
import * as C from '@/lib/chain';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(_: Request, ctx: { params: Promise<{ p: string[] }> }) {
  const [kind, id = ''] = (await ctx.params).p;
  try {
    let data: unknown, ttl = 10;
    if (kind === 'stats') { data = await C.stats(); ttl = 20; }
    else if (kind === 'blocks') data = await C.recentBlocks();
    else if (kind === 'mempool') data = await C.mempool();
    else if (kind === 'block') { data = await C.block(id); ttl = (data as any).status === 'final' ? 86400 : 15; }
    else if (kind === 'tx') data = await C.tx(id);
    else if (kind === 'address') { data = await C.address(id); ttl = 20; }
    else if (kind === 'header') { data = await C.rawHeader(id); ttl = 86400; }
    else if (kind === 'proof') { data = await C.txProof(id); ttl = 60; }
    else return NextResponse.json({ error: 'Unknown endpoint' }, { status: 404 });
    return NextResponse.json(data, { headers: { 'cache-control': `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 3}`, 'access-control-allow-origin': '*' } });
  } catch (e) {
    const nf = e instanceof C.NotFound;
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: nf ? 404 : 502, headers: { 'cache-control': 'no-store' } });
  }
}
