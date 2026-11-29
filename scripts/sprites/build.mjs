// Builds the pet sprites: scripts/sprites/grids/<name>.txt -> public/pet/<name>.png
//
//   node scripts/sprites/build.mjs
//
// Each grid is 32 lines of 32 letters, one letter per pixel (see PALETTE below).
// "." is transparent. To fix a pixel: change the letter, run this, commit both files.
// The grids were cut from docs/design/lumo-sprite-sheet.jpg (and hungry.jpg), then
// hand-fixed where the JPG was blurry. No dependencies: plain Node + zlib.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const GRIDS = join(here, 'grids');
const OUT = join(here, '..', '..', 'public', 'pet');
const SIZE = 32;

// The designer's 8 colours (same hex as app/globals.css) + white eye highlights.
export const PALETTE = {
  '#': '4a4570', // plum ink: outline, eyes
  Y: 'ffe9a8', // butter: body
  P: 'ffd3b6', // peach: shade
  g: 'fff7da', // glow: light belly
  M: 'b8ebdd', // mint: wings
  L: 'cfc6f5', // lavender: wing veins
  C: 'ffc2d9', // cotton candy: cheeks
  R: 'ff8a8a', // soft alert: heart, mouth
  W: 'ffffff', // eye highlight
};

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** 32 strings of 32 letters -> PNG bytes (RGBA). Throws on a bad grid. */
export function gridToPng(lines, name = 'grid') {
  if (lines.length !== SIZE || lines.some((l) => l.length !== SIZE)) {
    throw new Error(`${name}: must be ${SIZE} lines of ${SIZE} letters`);
  }
  const raw = Buffer.alloc(SIZE * (1 + SIZE * 4)); // each row: filter byte 0 + RGBA pixels
  lines.forEach((line, y) => {
    [...line].forEach((ch, x) => {
      const at = y * (1 + SIZE * 4) + 1 + x * 4;
      if (ch === '.') return; // transparent (already 0)
      const hex = PALETTE[ch];
      if (!hex) throw new Error(`${name}: unknown letter "${ch}" at row ${y}, column ${x}`);
      raw.writeUInt32BE(((parseInt(hex, 16) << 8) | 0xff) >>> 0, at);
    });
  });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const file of readdirSync(GRIDS).filter((f) => f.endsWith('.txt'))) {
    const name = file.replace(/\.txt$/, '');
    const lines = readFileSync(join(GRIDS, file), 'utf8').split(/\r?\n/).filter(Boolean);
    writeFileSync(join(OUT, `${name}.png`), gridToPng(lines, name));
    console.log(`public/pet/${name}.png`);
  }
}
