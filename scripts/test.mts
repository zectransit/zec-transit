import fs from 'node:fs';
import * as Z from '../lib/zcash.ts';
let fail = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
// F4Jumble + unified addresses against the official ZIP 316 vectors
const f4 = JSON.parse(fs.readFileSync('tv/f4jumble.json', 'utf8')).slice(2);
ok(f4.every((v: string[]) => Z.hex(Z.f4jumble(Z.unhex(v[0]))) === v[1] && Z.hex(Z.f4jumbleInv(Z.unhex(v[1]))) === v[0]), `F4Jumble vectors (${f4.length})`);
const ua = JSON.parse(fs.readFileSync('tv/unified_address.json', 'utf8')).slice(2);
let uaOk = 0;
for (const v of ua) { const d = Z.decodeAddress(v[6]); const want = [v[0], v[1], v[2], v[3]].filter(Boolean); if (d.valid && want.every((w: string) => d.receivers!.some((r) => r.data === w))) uaOk++; else console.log('  ', v[6].slice(0, 30), d.error); }
ok(uaOk === ua.length, `Unified address vectors (${uaOk}/${ua.length})`);
ok(Z.decodeAddress('t1MKn34KBa8Xh4g8qU8psibBXvURafphVn7').kind === 'Transparent address (P2PKH)', 't1 address');
ok(Z.decodeAddress('t3fbJDFn6mBdpFAgGdNPnMGRjEdGS2GB6JE').kind === 'Transparent address (P2SH)', 't3 address');
ok(!Z.decodeAddress('t1MKn34KBa8Xh4g8qU8psibBXvURafphVn8').valid, 'bad checksum rejected');
// Issuance
ok(Z.subsidyZat(3718405) === 52083333, 'subsidy now = 0.52083333');
ok(Z.subsidyZat(3543404) === 156250000 && Z.subsidyZat(2726399) === 312500000 && Z.subsidyZat(653599) === 1250000000 && Z.subsidyZat(1046400) === 312500000, 'subsidy history');
ok(Z.nextHalving(3718405).height === 6132390, 'next halving height ' + Z.nextHalving(3718405).height);
// Fees, memo, ZIP 321
ok(Z.zip317({ tIn: 1, tOut: 2 }).feeZat === 10000 && Z.zip317({ orchardActions: 5, tIn: 1 }).feeZat === 30000, 'ZIP 317');
const uri = Z.zip321Build([{ address: ua[0][6], amount: '1.5', memo: 'thanks ✓' }, { address: 't1MKn34KBa8Xh4g8qU8psibBXvURafphVn7', amount: '0.1' }]);
const back = Z.zip321Parse(uri);
ok(back.payments.length === 2 && back.payments[0].memo === 'thanks ✓' && back.totalZec === '1.6', 'ZIP 321 round trip');
ok(Z.memoDecode(Z.memoEncode('héllo').hex) === 'héllo', 'memo round trip');
// Live header: hash, target, Equihash
const h = Number(process.argv[2] || 3718405);
const r = await fetch(`https://api.blockchair.com/zcash/raw/block/${h}`).then((x) => x.json());
const hd = Z.parseHeader(Z.unhex(r.data[h].raw_block.slice(0, 3000)));
const t0 = Date.now(); const checks = Z.checkHeader(hd, null, {}); console.log('  hash', hd.hash, Date.now() - t0, 'ms');
ok(checks.every((c) => c.ok), `live header ${h}: ` + checks.map((c) => `${c.id}=${c.ok}`).join(' '));
const bad = Uint8Array.from(hd.solution); bad[100] ^= 1;
ok(!Z.equihashVerify(hd.pow, bad).ok, 'tampered solution rejected');
ok(Z.merkleRoot(['77a78adda24e7d7164b05171f69e7f98d8527f0a4a03431332986b731db8819c']) === '77a78adda24e7d7164b05171f69e7f98d8527f0a4a03431332986b731db8819c', 'merkle single');
const ids = ['aa'.repeat(32), 'bb'.repeat(32), 'cc'.repeat(32)];
ok(Z.merkleClimb(ids[2], Z.merkleProof(ids, 2)) === Z.merkleRoot(ids) && Z.merkleClimb(ids[0], Z.merkleProof(ids, 0)) === Z.merkleRoot(ids), 'merkle proof');
ok(Math.abs(Z.heightToTime(3543405, [3718405, 1798313005]) - 1793932442) < 2 && Z.timeToHeight(1798313005 + 250, [3718405, 1798313005]) === 3718415, 'height/time');
process.exit(fail ? 1 : 0);
