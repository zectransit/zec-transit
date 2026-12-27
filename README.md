# Zec Transit

**Check Zcash yourself. Reveal nothing.**

Fifteen tools for Zcash on live mainnet data, plus an MCP server for AI agents.
Most sites show you what an explorer says. Here your own browser redoes the work
before it shows a tick.

Site: https://www.zectransit.live · X: https://x.com/Zectransit

## What it checks

| Tool | What it does |
| --- | --- |
| Zec Verify | Pulls the newest block headers as raw bytes and checks, on your device, the double SHA-256 hash, the proof-of-work target, the Equihash (200,9) solution, the link to the previous block and the Merkle root |
| Zec Proof | Builds a receipt for a transaction: Merkle inclusion proof, re-climbed in the browser up to a header whose proof of work is checked |
| Zec Shield | Decodes any Zcash address locally (transparent, Sapling, unified with F4Jumble). The address never leaves the page |
| Zec Node, Scan, Confirm | Block, transaction and confirmation lookups |
| Zec Fee | ZIP 317 fee from the shape of a transaction |
| Zec Pay | ZIP 321 payment links and QR codes, built and parsed |
| Zec Memo | 512-byte memo encoder and decoder |
| Zec Halving, Supply, Mining, Time, Convert | Issuance, pools, mining estimates, height and time maths |
| MCP console | Try the agent tools from the page |

Not checked yet: the difficulty adjustment between blocks and the contents of
each transaction (signatures, shielded proofs).

## MCP server

Streamable HTTP, stateless, no key:

```
https://www.zectransit.live/mcp
```

19 tools, all prefixed `zec_` (for example `zec_verify_header`, `zec_tx_proof`,
`zec_decode_address`, `zec_issuance`). `tools/list` returns the full schema.

## Run it

```
npm install
npm run dev      # http://localhost:3730
npm test         # protocol checks
```

`npm test` runs the official ZIP 316 vectors (F4Jumble, 60 unified addresses),
the issuance schedule, ZIP 317, ZIP 321, memos, Merkle proofs, and verifies a
live mainnet header including its Equihash solution. It needs network access
for the live header.

## Layout

- `lib/zcash.ts` — pure protocol code: header parsing, target, Equihash
  verification, Merkle trees, address decoding, fees, payment URIs, issuance.
  No network, runs the same in the browser and on the server.
- `lib/chain.ts` — readers for public mainnet data, with a short cache.
- `lib/mcp-tools.ts`, `app/mcp/route.ts` — the MCP server.
- `components/tools/` — one component per tool.
- `scripts/dither.mjs` — turns the engravings into 1-bit ordered-dither bitmaps.
- `tv/` — ZIP 316 test vectors from the Zcash project (MIT).

## Data

Chain data is read from public Zcash mainnet sources. Anything the site marks
with a tick was recomputed from raw bytes, not taken from those sources.
Figures labelled as projections (such as the next halving height) are computed
by this code and are not consensus facts.

## License

MIT
