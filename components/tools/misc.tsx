'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import * as Z from '@/lib/zcash';
import { api, useStats, fmt, zec, dur } from '@/lib/client';
import { Panel, KV, Num, Field, Copy, Err } from '@/components/ui';
import { LiveBlocks } from './chain';

/* ───────── Zec Node ───────── */
export function Node() {
  const { stats } = useStats(15_000);
  const [mine, setMine] = useState(''), [mbps, setMbps] = useState('100');
  const [cfg, setCfg] = useState({ dir: '/var/lib/zebra', listen: '0.0.0.0:8233', rpc: true, rpcAddr: '127.0.0.1:8232', peers: '' });
  const gb = (stats?.chainBytes ?? 0) / 1e9, disk = Math.ceil((gb * 1.3 + 20) / 10) * 10, dl = (gb * 8000) / (Number(mbps) || 1);
  const h = Number(mine) || 0, left = stats ? Math.max(0, stats.height - h) : 0;
  const toml = [`# zebrad.toml, built by Zec Transit`, `[network]`, `network = "Mainnet"`, `listen_addr = "${cfg.listen}"`, ...(cfg.peers.trim() ? [`initial_mainnet_peers = [${cfg.peers.split(/[\s,]+/).filter(Boolean).map((p) => `"${p}"`).join(', ')}]`] : []), ``, `[state]`, `cache_dir = "${cfg.dir}"`, ``, ...(cfg.rpc ? [`[rpc]`, `listen_addr = "${cfg.rpcAddr}"`, ``] : []), `[tracing]`, `use_color = true`].join('\n');
  return (<>
    <Panel title="node / sync-check" tag={stats ? `tip ${fmt(stats.height)}` : 'loading'}>
      <Num label="The height your node shows" value={mine} set={(x) => setMine(x.replace(/\D/g, ''))} placeholder={stats ? String(stats.height) : ''} />
      {mine && stats && (<>
        <p className="big">{h >= stats.height ? 'In sync' : `${((h / stats.height) * 100).toFixed(2)}%`}</p>
        <div className="bar"><i style={{ width: `${Math.min(100, (h / stats.height) * 100)}%` }} /></div>
        <KV rows={[['Blocks behind', fmt(left)], ['Chain time behind', left ? dur(Math.max(0, Date.now() / 1000 - Z.heightToTime(h, [stats.height, stats.lastBlockTime || Math.floor(Date.now() / 1000)]))) : 'None'], ['Verdict', left <= 3 ? 'Your node is at the tip.' : left < 500 ? 'Nearly there: a few minutes of blocks.' : 'Still syncing. The last stretch is slower because recent blocks hold more shielded data.']]} />
      </>)}
    </Panel>
    <Panel title="node / requirements" tag="live chain size">
      <Num label="Your download speed, Mbit/s" value={mbps} set={setMbps} />
      <KV rows={[['Chain data today', stats ? `${fmt(gb, 0)} GB` : '—'], ['Disk to plan for', stats ? `${fmt(disk)} GB (data plus 30% and room to grow)` : '—'], ['Download alone', stats ? dur(dl) : '—'], ['Blocks to verify', stats ? fmt(stats.height) : '—'], ['Memory', '16 GB is comfortable, 8 GB works'], ['Open port', '8233 inbound, optional but it helps the network']]} />
      <p className="note">The download figure is the transfer alone at a steady speed. A node also verifies every block and every shielded proof since 2016, which usually takes longer than the download and depends on your CPU and disk. An SSD matters more than anything else.</p>
    </Panel>
    <Panel title="node / zebrad.toml" tag="settings file">
      <div className="grid2">
        <Field label="Data folder"><input className="in" value={cfg.dir} onChange={(e) => setCfg({ ...cfg, dir: e.target.value })} /></Field>
        <Field label="Peer listen address"><input className="in" value={cfg.listen} onChange={(e) => setCfg({ ...cfg, listen: e.target.value })} /></Field>
        <Field label="RPC for wallets and tools"><select className="in" value={cfg.rpc ? '1' : '0'} onChange={(e) => setCfg({ ...cfg, rpc: e.target.value === '1' })}><option value="1">On, this machine only</option><option value="0">Off</option></select></Field>
        <Field label="RPC address"><input className="in" value={cfg.rpcAddr} disabled={!cfg.rpc} onChange={(e) => setCfg({ ...cfg, rpcAddr: e.target.value })} /></Field>
      </div>
      <Field label="Extra first peers, optional (host:port, separated by spaces)"><input className="in" value={cfg.peers} onChange={(e) => setCfg({ ...cfg, peers: e.target.value })} placeholder="leave empty to use Zebra's defaults" /></Field>
      <pre className="code">{toml}</pre>
      <div className="row"><Copy text={toml} label="Copy file" /><span className="note">Save as zebrad.toml, then start with: zebrad -c zebrad.toml start</span></div>
      <p className="note">These are the long-standing Zebra settings. Keep the RPC address on 127.0.0.1 unless you know why you need otherwise: an open RPC port lets strangers query your node. Check the Zebra book for options added in your version.</p>
    </Panel>
    <Panel title="node / live-blocks" tag="every 15s"><LiveBlocks limit={8} /></Panel>
  </>);
}

/* ───────── Zec Shield ───────── */
const SAMPLE = 'u1l8xunezsvhq8fgzfl7404m450nwnd76zshscn6nfys7vyz2ywyh4cc5daaq0c7q2su5lqfh23sp7fkf3kt27ve5948mzpfdvckzaect2jtte308mkwlycj2u0eac077wu70vqcetkxf';
export function Shield() {
  const [a, setA] = useState(''), [bal, setBal] = useState<any>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const info = a.trim() ? Z.decodeAddress(a) : null;
  useEffect(() => { setBal(null); setErr(''); }, [a]);
  const canBal = info?.valid && info.privacy === 'transparent' && info.network === 'mainnet' && !info.kind?.startsWith('TEX');
  const label = info?.privacy === 'shielded' ? 'Private' : info?.privacy === 'both' ? 'Private or public' : 'Public';
  return (
    <Panel title="shield / decode" tag="offline">
      <Field label="Zcash address"><textarea className="in" rows={3} value={a} onChange={(e) => setA(e.target.value)} placeholder="t1…  t3…  zs1…  u1…  tex1…" spellCheck={false} /></Field>
      <div className="row" style={{ gap: 18 }}><button className="link" style={{ fontSize: 14 }} onClick={() => setA(SAMPLE)}>Try a unified address</button><button className="link" style={{ fontSize: 14 }} onClick={() => setA('t3fbJDFn6mBdpFAgGdNPnMGRjEdGS2GB6JE')}>Try a transparent address</button></div>
      {info && !info.valid && <Err>{info.error}</Err>}
      {info?.valid && (<>
        <p className="big" style={{ color: info.privacy === 'transparent' ? 'var(--red-hi)' : 'var(--ink)' }}>{label}</p>
        <p className="soft">{info.note}</p>
        <KV rows={[['Type', info.kind], ['Network', info.network === 'mainnet' ? 'Mainnet' : 'Testnet: these coins have no value'], ['Checksum', 'Valid'],
          ...(info.receivers ?? []).map((r, i) => [`Receiver ${i + 1}`, <span key={i}><b style={{ color: r.pool === 'transparent' ? 'var(--red-hi)' : 'var(--ink)' }}>{r.type}</b> <span className="muted">· {r.pool}</span><br /><span className="muted">{r.data}</span></span>] as [string, React.ReactNode])]} />
        {canBal && !bal && <button className="btn ghost" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => { setBusy(true); api(`address/${info.input}`).then(setBal).catch((e) => setErr(e.message)).finally(() => setBusy(false)); }}>{busy ? 'Looking' : 'Look up its public balance'}</button>}
        <Err>{err}</Err>
        {bal && <KV rows={[['Balance', `${zec(bal.balance_zat)} ZEC`], ['Total received', `${zec(bal.received_zat)} ZEC`], ['Total sent', `${zec(bal.sent_zat)} ZEC`]]} />}
      </>)}
      <p className="note">Decoding happens on your device: Base58Check for t-addresses, Bech32 for Sapling, Bech32m plus the F4Jumble un-mixing step for unified addresses. The decoder passes all 60 official ZIP 316 test vectors. The balance lookup is the only step that contacts a server, and only when you press the button. Receivers of a type this tool does not know are listed as unknown rather than hidden.</p>
    </Panel>
  );
}

/* ───────── Zec Pay ───────── */
type P = { address: string; amount: string; memo: string };
export function Pay() {
  const [mode, setMode] = useState<'b' | 'r'>('b'), [ps, setPs] = useState<P[]>([{ address: '', amount: '', memo: '' }]), [qr, setQr] = useState(''), [uriIn, setUriIn] = useState('');
  const { stats } = useStats();
  let uri = '', err = '';
  if (ps.some((p) => p.address.trim())) { try { uri = Z.zip321Build(ps.filter((p) => p.address.trim())); } catch (e: any) { err = e.message; } }
  useEffect(() => { if (!uri) { setQr(''); return; } QRCode.toDataURL(uri, { margin: 2, width: 520, errorCorrectionLevel: 'M', color: { dark: '#0a0a0b', light: '#f3f2ef' } }).then(setQr).catch(() => setQr('')); }, [uri]);
  const up = (i: number, k: keyof P, v: string) => setPs(ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  let parsed: ReturnType<typeof Z.zip321Parse> | null = null, perr = '';
  if (mode === 'r' && uriIn.trim()) { try { parsed = Z.zip321Parse(uriIn); } catch (e: any) { perr = e.message; } }
  const total = ps.reduce((n, p) => n + (Number(p.amount) || 0), 0);
  return (
    <Panel title="pay / zip-321" tag="offline">
      <div className="tabs"><button className={mode === 'b' ? 'on' : ''} onClick={() => setMode('b')}>Build a link</button><button className={mode === 'r' ? 'on' : ''} onClick={() => setMode('r')}>Read a link</button></div>
      {mode === 'b' ? (<>
        {ps.map((p, i) => { const info = p.address.trim() ? Z.decodeAddress(p.address) : null; return (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: i ? '1px solid var(--line)' : 0, paddingTop: i ? 16 : 0 }}>
            <Field label={`Recipient ${ps.length > 1 ? i + 1 : ''} address`}><input className="in" value={p.address} onChange={(e) => up(i, 'address', e.target.value)} placeholder="Any Zcash address" spellCheck={false} /></Field>
            {info && <span className="mono" style={{ color: info.valid ? 'var(--muted)' : 'var(--red-hi)' }}>{info.valid ? `${info.kind} · ${info.privacy === 'transparent' ? 'public payment' : 'private payment'}` : info.error}</span>}
            <div className="row"><div style={{ width: 170 }}><Num label="Amount, ZEC" value={p.amount} set={(v) => up(i, 'amount', v)} placeholder="optional" /></div>
              <div className="grow"><Field label="Memo"><input className="in" value={p.memo} disabled={info?.privacy === 'transparent'} onChange={(e) => up(i, 'memo', e.target.value)} placeholder={info?.privacy === 'transparent' ? 'transparent addresses cannot take a memo' : 'optional, shielded only'} /></Field></div>
              {ps.length > 1 && <button className="btn ghost sm" style={{ height: 42 }} onClick={() => setPs(ps.filter((_, j) => j !== i))}>Remove</button>}</div>
          </div>); })}
        <button className="link" style={{ alignSelf: 'flex-start', fontSize: 14 }} onClick={() => setPs([...ps, { address: '', amount: '', memo: '' }])}>Add another recipient</button>
        <Err>{err}</Err>
        {uri && (<>
          <pre className="code">{uri}</pre>
          <div className="row"><Copy text={uri} label="Copy link" /><a className="btn ghost sm" href={uri}>Open in a wallet</a>{qr && <a className="btn ghost sm" href={qr} download="zcash-payment.png">Save QR</a>}{total > 0 && <span className="note">Total {total} ZEC{stats?.price ? ` · about $${fmt(total * stats.price, 2)}` : ''}</span>}</div>
          {qr && <img src={qr} alt="Payment QR code" width={260} height={260} style={{ imageRendering: 'pixelated', border: '1px solid var(--line-2)' }} />}
        </>)}
      </>) : (<>
        <Field label="Payment link"><textarea className="in" rows={4} value={uriIn} onChange={(e) => setUriIn(e.target.value)} placeholder="zcash:…" spellCheck={false} /></Field>
        <Err>{perr}</Err>
        {parsed && (<>
          <p className="big">{parsed.totalZec} <span className="muted" style={{ fontSize: 28 }}>ZEC to {parsed.payments.length} recipient{parsed.payments.length > 1 ? 's' : ''}</span></p>
          {parsed.payments.map((p, i) => <KV key={i} rows={[[`Recipient ${i + 1}`, p.address], ['Address check', p.info.valid ? `${p.info.kind} · ${p.info.privacy === 'transparent' ? 'PUBLIC payment' : 'private payment'}` : <span className="red">{p.info.error}</span>], ['Amount', p.amount ? `${p.amount} ZEC` : 'Left for you to choose'], ['Memo', p.memo ?? null], ['Label', p.label ?? null], ['Message', p.message ?? null]]} />)}
        </>)}
      </>)}
      <p className="note">ZIP 321 is the standard format wallets understand for payment requests. A link is only a request: nothing moves until the payer approves it in their own wallet. Before paying a link you received, read it here: you see every recipient, whether each payment would be private or public, and the memo in clear text.</p>
    </Panel>
  );
}

/* ───────── Zec MCP ───────── */
const EXAMPLES: Record<string, any> = {
  zec_verify_header: { block: 3718405 }, zec_block: { block: 3718405 }, zec_transaction: { txid: 'd08f99e1243cfa23100a39b6b9509abbba6c158c68924a89a6e4719ae3fb8484' }, zec_tx_proof: { txid: 'd08f99e1243cfa23100a39b6b9509abbba6c158c68924a89a6e4719ae3fb8484' }, zec_confirmations: { txids: ['d08f99e1243cfa23100a39b6b9509abbba6c158c68924a89a6e4719ae3fb8484'], target: 12 },
  zec_decode_address: { address: SAMPLE }, zec_address_balance: { address: 't3fbJDFn6mBdpFAgGdNPnMGRjEdGS2GB6JE' }, zec_estimate_fee: { tIn: 1, tOut: 2 }, zec_mining_estimate: { hashrate: 140000, poolFeePct: 1, watts: 1550, kwhPrice: 0.1 },
  zec_payment_uri: { payments: [{ address: 't3fbJDFn6mBdpFAgGdNPnMGRjEdGS2GB6JE', amount: '0.25' }] }, zec_parse_payment_uri: { uri: 'zcash:t3fbJDFn6mBdpFAgGdNPnMGRjEdGS2GB6JE?amount=0.25' },
  zec_block_time: { height: 4000000 }, zec_memo: { text: 'Thanks for lunch' }, zec_convert: { amount: 1, from: 'zec' }, zec_node_plan: { mbps: 100 },
};
export function Mcp() {
  const [tools, setTools] = useState<any[]>([]), [name, setName] = useState('zec_verify_header'), [args, setArgs] = useState(''), [out, setOut] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [ms, setMs] = useState(0);
  const rpc = (method: string, params: any) => fetch('/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).then((r) => r.json());
  useEffect(() => { rpc('tools/list', {}).then((r) => setTools(r.result?.tools ?? [])).catch(() => setErr('Could not reach the endpoint.')); }, []);
  useEffect(() => { setArgs(JSON.stringify(EXAMPLES[name] ?? {}, null, 2)); setOut(''); }, [name]);
  const tool = tools.find((t) => t.name === name);
  let parsed: any = {}, bad = false; try { parsed = JSON.parse(args || '{}'); } catch { bad = true; }
  const request = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: parsed } }, null, 2);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const settings = JSON.stringify({ mcpServers: { 'zec-transit': { url: `${origin}/mcp` } } }, null, 2);
  async function run() { setBusy(true); setErr(''); const t0 = performance.now(); try { const r = await rpc('tools/call', { name, arguments: parsed }); setMs(performance.now() - t0); const text = r.result?.content?.[0]?.text ?? JSON.stringify(r.error ?? r, null, 2); setOut(text); if (r.result?.isError) setErr('The tool reported an error.'); } catch (e: any) { setErr(e.message); } setBusy(false); }
  return (<>
    <Panel title="mcp / tools-call" tag={tools.length ? `${tools.length} tools` : 'loading'}>
      <div className="row"><select className="in grow" value={name} onChange={(e) => setName(e.target.value)}>{(tools.length ? tools : [{ name }]).map((t) => <option key={t.name}>{t.name}</option>)}</select><button className="btn" onClick={run} disabled={busy || bad}>{busy ? 'Running' : 'Run tool'}</button></div>
      {tool && <p className="soft">{tool.description}</p>}
      <Field label={tool && !Object.keys(tool.inputSchema.properties).length ? 'Arguments (this tool takes none)' : 'Arguments, JSON'}><textarea className="in" rows={Math.min(9, args.split('\n').length + 1)} value={args} onChange={(e) => setArgs(e.target.value)} spellCheck={false} /></Field>
      {bad && <Err>The arguments are not valid JSON.</Err>}
      <Field label="Request an agent sends"><pre className="code" style={{ maxHeight: 220 }}>{request}</pre></Field>
      <Err>{err}</Err>
      {out && <Field label={`Answer · ${ms.toFixed(0)} ms`}><pre className="code">{out}</pre></Field>}
    </Panel>
    <Panel title="mcp / connect" tag="public, read-only">
      <KV rows={[['Endpoint', <span key="e" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>{origin}/mcp <Copy text={`${origin}/mcp`} /></span>], ['Transport', 'Streamable HTTP, stateless, JSON answers'], ['Access', 'No login, no key. Read-only tools over public Zcash data.'], ['Protocol', 'MCP 2025-06-18, also answers 2025-03-26 and 2024-11-05']]} />
      <Field label="Settings entry many agent apps accept"><pre className="code">{settings}</pre></Field>
      <div className="row"><Copy text={settings} label="Copy settings" /></div>
      <p className="note">This console calls the live endpoint, the same one an agent reaches. zec_verify_header does not pass on what a data source says: it downloads the raw header and re-runs the proof-of-work check on the server before answering. The settings format differs between agent apps, so check your app's own instructions.</p>
    </Panel>
  </>);
}
