// The pet sprites (public/pet/*.png, built by scripts/sprites/build.mjs).
// Reads the PNG header directly, so no image library is needed.

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOODS } from '@/lib/contract';
import { gridToPng, PALETTE } from '../scripts/sprites/build.mjs';

const PET = join(process.cwd(), 'public', 'pet');
const GRIDS = join(process.cwd(), 'scripts', 'sprites', 'grids');
const SIGNATURE = '89504e470d0a1a0a';

function header(file) {
  const b = readFileSync(join(PET, file));
  return { signature: b.subarray(0, 8).toString('hex'), width: b.readUInt32BE(16), height: b.readUInt32BE(20), colourType: b[25] };
}

describe('pet sprites', () => {
  it('idle.png exists (the fallback for every mood)', () => {
    expect(existsSync(join(PET, 'idle.png'))).toBe(true);
  });

  it('every mood has its sprite, as a 32×32 PNG with transparency (RGBA)', () => {
    for (const mood of MOODS) {
      const h = header(`${mood}.png`);
      expect(h.signature, mood).toBe(SIGNATURE);
      expect([h.width, h.height], mood).toEqual([32, 32]);
      expect(h.colourType, mood).toBe(6); // RGBA
    }
  });

  it('the committed PNGs match their grids (rebuild with: node scripts/sprites/build.mjs)', () => {
    for (const file of readdirSync(GRIDS).filter((f) => f.endsWith('.txt'))) {
      const name = file.replace(/\.txt$/, '');
      const lines = readFileSync(join(GRIDS, file), 'utf8').split(/\r?\n/).filter(Boolean);
      expect(readFileSync(join(PET, `${name}.png`)).equals(gridToPng(lines, name)), name).toBe(true);
    }
  });

  it('grids use only palette letters and are exactly 32×32', () => {
    const allowed = new Set([...Object.keys(PALETTE), '.']);
    for (const file of readdirSync(GRIDS).filter((f) => f.endsWith('.txt'))) {
      const lines = readFileSync(join(GRIDS, file), 'utf8').split(/\r?\n/).filter(Boolean);
      expect(lines, file).toHaveLength(32);
      for (const line of lines) {
        expect(line, file).toHaveLength(32);
        for (const ch of line) expect(allowed.has(ch), `${file}: "${ch}"`).toBe(true);
      }
    }
  });

  it('a bad grid is refused with a clear message', () => {
    expect(() => gridToPng(['.'.repeat(32)], 'tiny')).toThrow(/32 lines/);
    expect(() => gridToPng(Array(32).fill('Z'.repeat(32)), 'odd')).toThrow(/unknown letter "Z"/);
  });
});
