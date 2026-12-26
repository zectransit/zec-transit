// Turns the grayscale engravings into 1-bit ordered-dither bitmaps (white ink on transparent),
// with a few shifted row bands for the scrambled look. Colour is applied in CSS through a mask.
import sharp from 'sharp';
import path from 'node:path';
const SRC = process.argv[2], OUT = process.argv[3];
const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
function rng(seed){ let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
async function run(name, w, opts = {}) {
  let img = sharp(path.join(SRC, `src-${name}.webp`));
  if (opts.crop) img = img.extract(opts.crop);
  const { data, info } = await img.resize({ width: w }).greyscale().normalise().gamma(opts.gamma ?? 1.0).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, r = rng(opts.seed ?? 7);
  const shift = new Int16Array(H);
  for (let b = 0; b < (opts.bands ?? 7); b++) {
    const y0 = Math.floor(r() * H), h = 2 + Math.floor(r() * 9), dx = Math.round((r() - 0.5) * 2 * (opts.jitter ?? 14));
    for (let y = y0; y < Math.min(H, y0 + h); y++) shift[y] = dx;
  }
  const out = Buffer.alloc(W * H * 4);
  const cut = opts.floor ?? 22;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = x - shift[y];
    const v = sx < 0 || sx >= W ? 0 : data[y * W + sx];
    const t = (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) * 4 + (r() - 0.5) * 18;
    const on = v > cut && v > t;
    const o = (y * W + x) * 4;
    out[o] = out[o + 1] = out[o + 2] = 255; out[o + 3] = on ? 255 : 0;
  }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, colours: 2, compressionLevel: 9 }).toFile(path.join(OUT, `${name}.png`));
  console.log(name, W, H);
}
await run('hero', 720, { seed: 11 });
await run('hands', 640, { seed: 23 });
await run('clock', 640, { seed: 5, gamma: 1.4 });
await run('courier', 300, { seed: 3, crop: { left: 160, top: 235, width: 1220, height: 2300 }, bands: 5, jitter: 8 });
await run('atlas', 340, { seed: 17, bands: 5, jitter: 8, crop: { left: 100, top: 160, width: 1340, height: 2380 } });
