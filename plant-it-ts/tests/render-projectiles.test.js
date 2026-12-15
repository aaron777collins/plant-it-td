// projectiles layer tests: projectileLook (the resolution order — particles.json wins, proto fallback map for
// towers with no art spec, and "nothing flies" for spec'd towers without a projectile entry). Drawing needs a
// canvas; covered by the match screen smoke pass.
import { describe, it, expect } from 'vitest';
import { projectileLook } from '../src/render/layers/projectiles.js';
/** @import { AttackView } from '../src/fx/particles.js' */

/** @param {import('../src/types/content.js').TowerAttackSpec | undefined} spec @returns {AttackView} */
const A = (spec) => /** @type {AttackView} */ ({ muzzle: null, trail: null, impact: null, spec });

describe('projectileLook', () => {
  it('uses the particles.json projectile entry when present', () => {
    const look = projectileLook(A({ projectile: { sprite: 'proj_pinecone', size: 22, spin: 540, shadow: true } }), 'pinecone_mortar');
    expect(look?.sprite).toBe('proj_pinecone');
    expect(look?.known).toBe(true);
    expect(look?.spin).toBe(540);
    expect(look?.size).toBe(22);
    expect(look?.shadow).toBe(true);
  });

  it('draws nothing for a tower the art knows without a projectile (Frostmint pulse, Sunburst hotspot)', () => {
    expect(projectileLook(A({ telegraph: 'sun_charge' }), 'sunburst_daisy')).toBeNull();
  });

  it('falls back to the proto map for towers with no art spec at all, then proj_thorn', () => {
    const look = projectileLook(A(undefined), 'frostmint');
    expect(look?.sprite).toBe('proj_frost');
    expect(look?.known).toBe(false);
    expect(projectileLook(A(undefined), 'mystery_tower')?.sprite).toBe('proj_thorn');
  });
});