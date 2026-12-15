// terrain layer tests: pure helpers only (no canvas). pathPieceId autotiling (straights/corners/T/cross/start/end),
// maskCells bridge-as-water, tileForCell bases + notches + planks + lilypads + decor/sprinkle, hashCell determinism.
import { describe, it, expect } from 'vitest';
import { hashCell, isPathCell, pathPieceId, maskCells, tileForCell } from '../src/render/layers/terrain.js';
/** @import { Course } from '../src/types/world.js' */

/**
 * Minimal Course: only the fields the terrain layer reads.
 * @param {string[]} rows one char per cell: g=grass p=path w=water s=sand t=stone r=rock b=bush d=decor R=bridge
 * @param {{n?: number, entrances?: {tx: number, ty: number}[], bed?: {tx: number, ty: number}, decor?: string[][]}} [opts]
 * @returns {Course}
 */
function course(rows, opts = {}) {
  /** @type {Record<string, import('../src/types/world.js').TerrainKind>} */
  const K = { g: 'grass', p: 'path', w: 'water', s: 'sand', t: 'stone', r: 'rock', b: 'bush', d: 'decor', R: 'bridge' };
  return {
    n: opts.n ?? 1, id: 'test', name: 'Test', theme: 'meadow',
    width: rows[0]?.length ?? 0, height: rows.length,
    terrain: rows.map((row) => [...row].map((ch) => K[ch] ?? 'grass')),
    decor: opts.decor ?? rows.map((row) => [...row].map(() => '')),
    entrances: opts.entrances ?? [], bed: opts.bed ?? { tx: -1, ty: -1 },
    routes: [], waves: [], mult: { hp: 1, sunlight: 1, seeds: 1 },
  };
}

describe('pathPieceId', () => {
  it('maps neighbour masks to the autotile pieces', () => {
    expect(pathPieceId(course(['ggg', 'ppp', 'ggg']), 1, 1)).toBe('tile_path_h');       // ew
    const c2 = course(['gpg', 'gpg', 'gpg']);
    expect(pathPieceId(c2, 1, 1)).toBe('tile_path_v');                                  // ns
    expect(pathPieceId(c2, 1, 0)).toBe('tile_path_v');                                  // dead-end s -> v
    expect(pathPieceId(course(['gpp', 'ggp', 'ggg']), 2, 0)).toBe('tile_path_sw');      // corner sw
    expect(pathPieceId(course(['ggg', 'ppp', 'ppp']), 1, 1)).toBe('tile_path_t_s');     // sew -> t_s
    expect(pathPieceId(course(['gpg', 'ppp', 'gpg']), 1, 1)).toBe('tile_path_cross');   // nsew
    expect(pathPieceId(course(['ppg']), 0, 0)).toBe('tile_path_h');                     // dead-end e -> h
    expect(pathPieceId(course(['pg', 'gp']), 0, 0)).toBe('tile_path');                  // lone cell
  });
  it('gives entrances start tiles and the bed an end tile; side = path direction, first of n/e/s/w', () => {
    const mid = ['gpg', 'ppp', 'ggg'];
    expect(pathPieceId(course(mid, { entrances: [{ tx: 1, ty: 1 }] }), 1, 1)).toBe('tile_path_start_n');
    expect(pathPieceId(course(mid, { bed: { tx: 1, ty: 1 } }), 1, 1)).toBe('tile_path_end_n');
    const stub = course(['ppg'], { entrances: [{ tx: 0, ty: 0 }] });
    expect(pathPieceId(stub, 0, 0)).toBe('tile_path_start_e');
    const corner = course(['gpp', 'ggp', 'ggg'], { entrances: [{ tx: 2, ty: 0 }] });
    expect(pathPieceId(corner, 2, 0)).toBe('tile_path_start_s');
  });
});

describe('isPathCell / hashCell', () => {
  it('counts path and bridge as path', () => {
    const c = course(['pR', 'gg']);
    expect(isPathCell(c, 0, 0)).toBe(true);
    expect(isPathCell(c, 1, 0)).toBe(true);
    expect(isPathCell(c, 0, 1)).toBe(false);
    expect(isPathCell(c, 9, 9)).toBe(false);
  });
  it('is deterministic and position-sensitive', () => {
    expect(hashCell(3, 4, 5)).toBe(hashCell(3, 4, 5));
    expect(hashCell(3, 4, 5)).not.toBe(hashCell(4, 3, 5));
    expect(hashCell(3, 4, 5)).not.toBe(hashCell(3, 4, 6));
  });
});
describe('maskCells / water, sand, stone', () => {
  it('turns bridges into water for mask computation', () => {
    const m = maskCells(course(['wR', 'ww']));
    expect(m[0]?.[1]).toBe('water');
    expect(m[0]?.[0]).toBe('water');
  });

  it('autotiles water: masked bases, notches at inner corners, out-of-bounds is not a same side', () => {
    expect(tileForCell(course(['ggg', 'gwg', 'ggg']), 1, 1)).toEqual(['tile_water_none']);
    // an n whose centre hash avoids the 1-in-7 lilypad
    let nPlain = 2;
    for (let n = 1; n < 50; n++) if (hashCell(1, 1, n) % 7 !== 0) { nPlain = n; break; }
    const lake = course(['www', 'www', 'www'], { n: nPlain });
    expect(tileForCell(lake, 1, 1)).toEqual(['tile_water_nesw']);
    expect(tileForCell(lake, 0, 0)).toEqual(['tile_water_es']);
    expect(tileForCell(course(['wgg', 'wwg', 'ggg']), 0, 1)).toEqual(['tile_water_ne', 'tile_water_notch_ne']);
    expect(tileForCell(course(['ggg', 'gsg', 'ggg']), 1, 1)).toEqual(['tile_sand_none']);
  });

  it('replaces surrounded water with a lilypad 1 cell in 7 (deterministic by course n)', () => {
    let nOn = -1, nOff = -1;
    for (let n = 1; n < 200 && (nOn < 0 || nOff < 0); n++) {
      if (nOn < 0 && hashCell(2, 2, n) % 7 === 0) nOn = n;
      if (nOff < 0 && hashCell(2, 2, n) % 7 !== 0) nOff = n;
    }
    const lake = ['wwwww', 'wwwww', 'wwwww', 'wwwww', 'wwwww'];
    expect(tileForCell(course(lake, { n: nOn }), 2, 2)[0]).toBe('tile_lilypad');
    expect(tileForCell(course(lake, { n: nOff }), 2, 2)[0]).toBe('tile_water_nesw');
  });
});
describe('bridges and path cells', () => {
  it('draws the water base plus plank tiles: h when the path runs e/w, else v', () => {
    expect(tileForCell(course(['www', 'pRp', 'www']), 1, 1)).toEqual(['tile_water_ns', 'tile_bridge_h_ns']);
    expect(tileForCell(course(['www', 'wRw', 'www']), 1, 1)).toEqual(['tile_water_nesw', 'tile_bridge_v_nesw']);
  });

  it('neighbouring water blends under the bridge (bridge counted as water)', () => {
    expect(tileForCell(course(['www', 'wRw', 'www']), 0, 1)).toEqual(['tile_water_nes']);
  });

  it('path cells take their piece id', () => {
    expect(tileForCell(course(['gpg', 'gpg', 'gpg']), 1, 1)).toEqual(['tile_path_v']);
    const c = course(['gpg', 'ppp', 'ggg'], { entrances: [{ tx: 1, ty: 0 }], bed: { tx: 1, ty: 1 } });
    expect(tileForCell(c, 1, 0)).toEqual(['tile_path_start_s']);
    expect(tileForCell(c, 1, 1)).toEqual(['tile_path_end_n']);
  });
});
describe('decor cells', () => {
  const DEC = ['tile_cabbage', 'tile_carrots'];
  it('decor cells prefer a biome decor tile over the generator pick', () => {
    const c = course(['gdg', 'ggg', 'ggg'], { decor: [['', 'tile_pebbles', ''], ['', '', ''], ['', '', '']] });
    const out = tileForCell(c, 1, 0, DEC);
    expect(out[0]).toBe('tile_grass');
    expect(DEC).toContain(out[1]);
  });

  it('rock/bush cells keep the generator decor over grass', () => {
    const c = course(['rg', 'bg'], { decor: [['tile_boulders', ''], ['tile_tree', '']] });
    expect(tileForCell(c, 0, 0)).toEqual(['tile_grass', 'tile_boulders']);
    expect(tileForCell(c, 0, 1)).toEqual(['tile_grass', 'tile_tree']);
  });

  it('plain grass sprinkles biome decor deterministically (1 cell in 14)', () => {
    const c = course(['ggggg', 'ggggg', 'ggggg', 'ggggg', 'ggggg', 'ggggg', 'ggggg']);
    let sprinkled = 0;
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        const h = hashCell(x, y, 1);
        const out = tileForCell(c, x, y, DEC);
        if (h % 14 === 0) { sprinkled++; expect(out).toEqual(['tile_grass', DEC[(h >>> 8) % DEC.length]]); }
        else expect(out).toEqual(['tile_grass']);
      }
    }
    expect(sprinkled).toBeGreaterThan(0);
    expect(tileForCell(c, 0, 0, [])).toEqual(['tile_grass']);
  });
});