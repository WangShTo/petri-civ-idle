import type { BiomeOutfitPalette } from '../core/biomes';
import type { BiomeId, BuildingType, DropperId, MutationType } from '../core/types';

export interface PixelSprite {
  rows: string[];
  palette: Record<string, string>;
}

const cache = new Map<string, HTMLCanvasElement>();

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  key: string,
  sprite: PixelSprite,
  x: number,
  y: number,
  scale = 2,
  center = false,
): void {
  let off = cache.get(key);
  if (!off) {
    const h = sprite.rows.length;
    const w = sprite.rows[0]?.length ?? 1;
    off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const c = off.getContext('2d');
    if (c) {
      for (let ry = 0; ry < h; ry++) {
        const row = sprite.rows[ry];
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx];
          if (ch !== '.' && sprite.palette[ch]) {
            c.fillStyle = sprite.palette[ch];
            c.fillRect(rx, ry, 1, 1);
          }
        }
      }
    }
    cache.set(key, off);
  }
  const dw = off.width * scale;
  const dh = off.height * scale;
  const ox = center ? Math.round(x - dw / 2) : Math.round(x);
  const oy = center ? Math.round(y - dh / 2) : Math.round(y);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, ox, oy, dw, dh);
}

/**
 * Draw a biome-costumed mortal citizen sprite (plain/forest/mountain/desert/tundra + fused dual-tone armor/cloak!)
 * Cached per (mutation, biome, fusedBiome) so it costs 0 per-frame allocation.
 */
export function drawBiomeCitizenSprite(
  ctx: CanvasRenderingContext2D,
  mutation: MutationType,
  biome: BiomeId,
  fusedBiome: BiomeId | null,
  outfit: BiomeOutfitPalette,
  x: number,
  y: number,
  scale = 2,
): void {
  if (mutation !== 'primitive' && mutation !== 'oil_worker' && mutation !== 'zealot') {
    drawSprite(ctx, `cit_${mutation}`, CITIZEN_SPRITES[mutation], x, y, scale, true);
    return;
  }
  const key = `cit_bio_${mutation}_${biome}_${fusedBiome ?? 'none'}`;
  const base = CITIZEN_SPRITES[mutation];
  let sprite: PixelSprite;
  if (mutation === 'primitive') {
    sprite = {
      rows: [
        '..ggg...',
        '.gGGGg..',
        '.sssss..',
        '.sksks..',
        '.ztttz..',
        '.tTTTT..',
        '.tTTTT..',
        '..tTTt..',
        '..b..b..',
      ],
      palette: {
        g: outfit.hat,
        G: outfit.hatHi,
        s: '#fcd39d',
        k: '#1e1b4b',
        t: outfit.robe,
        T: outfit.robeHi,
        z: outfit.trim,
        b: '#334155',
      },
    };
  } else {
    sprite = {
      rows: base.rows,
      palette: {
        ...base.palette,
        m: outfit.hat,
        M: outfit.hatHi,
        i: outfit.robe,
        I: outfit.robeHi,
        y: outfit.trim,
        Y: outfit.trim,
      },
    };
  }
  drawSprite(ctx, key, sprite, x, y, scale, true);
}

export const CITIZEN_SPRITES: Record<MutationType, PixelSprite> = {
  primitive: {
    rows: [
      '..ggg.o.',
      '.gGGGgy.',
      '.sssssb.',
      '.sksksb.',
      '..ttttb.',
      '.tTTTT..',
      '.tTTTT..',
      '..tTTt..',
      '..b..b..',
    ],
    palette: {
      g: '#15803d',
      G: '#4ade80',
      s: '#fcd39d',
      k: '#1e1b4b',
      t: '#9a5b25',
      T: '#d97706',
      b: '#5c3416',
      o: '#f97316',
      y: '#fef08a',
    },
  },
  oil_worker: {
    rows: [
      '....c...',
      '...mM...',
      '.dMMMMd.',
      '.dMkyMd.',
      '.iIIIIiw',
      '.iIooIiw',
      '.iIIIIi.',
      '..dMMd..',
      '..d..d..',
    ],
    palette: {
      c: '#cbd5e1',
      m: '#475569',
      M: '#94a3b8',
      d: '#1e293b',
      k: '#0f172a',
      y: '#fb923c',
      i: '#334155',
      I: '#64748b',
      o: '#f59e0b',
      w: '#e2e8f0',
    },
  },
  ghost: {
    rows: [
      '..cccc..',
      '.cCCCCc.',
      '.cWCCWc.',
      '.ckCCkc.',
      '.cCCCCcy',
      '.cCttCcY',
      '.cCCCCc.',
      '.c.cc.c.',
      '........',
    ],
    palette: {
      c: '#0891b2',
      C: '#67e8f9',
      W: '#ecfeff',
      k: '#083344',
      t: '#38bdf8',
      y: '#facc15',
      Y: '#fef9c3',
    },
  },
  arc: {
    rows: [
      '..y.Y.y.',
      '..pppp..',
      '.pPPPPp.',
      '.pPkkPp.',
      '.pPYYPpy',
      '.pBBBBpY',
      '.pBYYBp.',
      '..p..p..',
      '..d..d..',
    ],
    palette: {
      y: '#facc15',
      Y: '#fef9c3',
      p: '#4338ca',
      P: '#6366f1',
      k: '#0f172a',
      B: '#312e81',
      d: '#1e1b4b',
    },
  },
  mutant: {
    rows: [
      '.pPPPPp.',
      'pPgPPgPp',
      '.gggggg.',
      '.gGkkGg.',
      'ggGGGGgg',
      '.gGGGGg.',
      '..gGGg..',
      '..g..g..',
      '..p..p..',
    ],
    palette: {
      p: '#7e22ce',
      P: '#c084fc',
      g: '#15803d',
      G: '#4ade80',
      k: '#fef08a',
    },
  },
  frostborn: {
    rows: [
      '..wwww..',
      '.wCCCCw.',
      '.wCkkCw.',
      '.wCCCCw.',
      '.cBBBBc.',
      '.cBwwBc.',
      '.cBBBBc.',
      '..c..c..',
      '..w..w..',
    ],
    palette: {
      w: '#f8fafc',
      C: '#bae6fd',
      c: '#38bdf8',
      B: '#0284c7',
      k: '#0c4a6e',
    },
  },
  cyborg: {
    rows: [
      '..cccc..',
      '.dMMMMd.',
      '.dMccMd.',
      '.dMMMMd.',
      'cIMMMMIc',
      'cIMrrMIc',
      '.dMMMMd.',
      '..d..d..',
      '..c..c..',
    ],
    palette: {
      c: '#38bdf8',
      d: '#0f172a',
      M: '#94a3b8',
      I: '#475569',
      r: '#ec4899',
    },
  },
  zealot: {
    rows: [
      '..yyyy..',
      '.yYYYYy.',
      '.sSkSs.y',
      '..rrrr.y',
      '.rRRRRry',
      '.rRyyRrb',
      '.rRRRRrb',
      '..r..r.b',
      '..b..b..',
    ],
    palette: {
      y: '#eab308',
      Y: '#fef08a',
      s: '#fcd39d',
      S: '#f59e0b',
      k: '#1e1b4b',
      r: '#991b1b',
      R: '#ef4444',
      b: '#78350f',
    },
  },
};

export const BUILDING_SPRITES: Record<BuildingType, PixelSprite> = {
  hut: {
    rows: [
      '.....bb.....',
      '...bbOObb...',
      '..bOOOOOOb..',
      '.bOOOOOOOObb',
      '..dddddddd..',
      '..dWWWWWWd..',
      '..dWWyyWWd..',
      '..dWWddWWd..',
      '..dddddddd..',
    ],
    palette: { b: '#7c2d12', O: '#d97706', d: '#78350f', W: '#e7cba0', y: '#fde047' },
  },
  farm: {
    rows: [
      '..g.y.g.y..',
      '.gYgYgYgYg.',
      'bbbbbbbbbbb',
      'bBbbBbbBbbB',
      '.gYgYgYgYg.',
      'bbbbbbbbbbb',
      'bBbbBbbBbbB',
    ],
    palette: { g: '#4d7c0f', Y: '#fde047', y: '#eab308', b: '#713f12', B: '#92400e' },
  },
  watchtower: {
    rows: [
      '...rRRRR...',
      '...r.......',
      '..dddddd...',
      '..dMkkMd...',
      '...dMMd....',
      '...dMMd....',
      '..ddMMdd...',
      '..dMMMMd...',
      '..dddddd...',
    ],
    palette: { r: '#b91c1c', R: '#ef4444', d: '#334155', M: '#94a3b8', k: '#0f172a' },
  },
  tomb: {
    rows: [
      '...gggg...',
      '..gGGGGg..',
      '..gGyyGg..',
      '..gGGGGg..',
      '..gGggGg..',
      '.dddddddd.',
    ],
    palette: { g: '#64748b', G: '#cbd5e1', y: '#fde047', d: '#334155' },
  },
  bonfire: {
    rows: ['....y....', '...oYo...', '..rOYYr..', '..rOOOr..', '.bbbrbbb.', 'bBBbbbBBb'],
    palette: { y: '#fef9c3', Y: '#fde047', o: '#fb923c', O: '#f97316', r: '#dc2626', b: '#5c3416', B: '#9a5b25' },
  },
  refinery: {
    rows: [
      '........cc..',
      '.......mMM..',
      '.ddddddmMM..',
      '.dMMMMMmMM..',
      '.dMrrMMmMM..',
      '.dMyyMMyMM..',
      '.dMMMMMmMM..',
      '.dMkkMMkMM..',
      '.ddddddddd..',
    ],
    palette: { c: '#cbd5e1', m: '#334155', M: '#64748b', d: '#1e293b', r: '#dc2626', y: '#f59e0b', k: '#0f172a' },
  },
  totem: {
    rows: [
      '...yyyy...',
      '..yYYYYy..',
      '..yYkYky..',
      'yyoYYYYoyy',
      '..oYYYYo..',
      '...oYYo...',
      '...oggo...',
      '..oYYYYo..',
      '..oooooo..',
    ],
    palette: { y: '#eab308', Y: '#fef08a', o: '#b45309', k: '#451a03', g: '#22c55e' },
  },
  ppt_tower: {
    rows: [
      '....cc....',
      '...cCCc...',
      '..cCyyCc..',
      '..cC..Cc..',
      '..cCyyCc..',
      '.cCCyyCCc.',
      '.cC....Cc.',
      '.cCCCCCCc.',
      '.dddddddd.',
    ],
    palette: { c: '#0284c7', C: '#38bdf8', y: '#fde047', d: '#1e293b' },
  },
  furnace: {
    rows: [
      '...cccc...',
      '..cCCCCc..',
      '.ddCCCCdd.',
      '.dMccccMd.',
      '.dMcWWcMd.',
      '.dMcCCcMd.',
      '.dMMMMMMd.',
      '.dddddddd.',
    ],
    palette: { c: '#0891b2', C: '#67e8f9', W: '#ecfeff', M: '#475569', d: '#1e293b' },
  },
  bridge_post: {
    rows: ['..yy..', '.bbbb.', '.bBBb.', '.bbbb.', '.bBBb.'],
    palette: { y: '#fde047', b: '#78350f', B: '#b45309' },
  },
  turret: {
    rows: ['...rr...', '..rRRr..', '.dMMMMd.', 'dMrrrrMd', 'dMMMMMMd', '.dddddd.'],
    palette: { r: '#e11d48', R: '#fda4af', M: '#64748b', d: '#1e293b' },
  },
  crater: {
    rows: [
      '...dddd...',
      '.ddooooDD.',
      'dooyYYyooD',
      'doYYYYYooD',
      '.ddooooDD.',
      '...dddd...',
    ],
    palette: { d: '#475569', D: '#1e293b', o: '#ea580c', y: '#f59e0b', Y: '#fef08a' },
  },
  cyber_spire: {
    rows: [
      '....pp....',
      '....cC....',
      '...dcCd...',
      '...dppd...',
      '..ddcCdd..',
      '..ddppdd..',
      '.dddcCddd.',
      '.dddddddd.',
    ],
    palette: { p: '#ec4899', c: '#0ea5e9', C: '#67e8f9', d: '#1e1b4b' },
  },
  spore_hive: {
    rows: [
      '...pppp...',
      '.ppPgPPpp.',
      'pPgPPPPgPp',
      '.ggGGGGgg.',
      '..gGGGGg..',
      '.ggGGGGgg.',
    ],
    palette: { p: '#7e22ce', P: '#c084fc', g: '#15803d', G: '#4ade80' },
  },
  monolith: {
    rows: [
      '....yy....',
      '...yYYy...',
      '...dYYd...',
      '..ddccdd..',
      '..ddYYdd..',
      '..ddccdd..',
      '.dddYYddd.',
      '.dddddddd.',
    ],
    palette: { y: '#ca8a04', Y: '#fef08a', c: '#38bdf8', d: '#1e293b' },
  },
};

export const EXTRA_SPRITES = {
  pine: {
    rows: ['....g....', '...gGg...', '..gGGGg..', '...gGg...', '..gGGGg..', '.gGGGGgg.', '..ggggg..', '....b....'],
    palette: { g: '#14532d', G: '#22c55e', b: '#713f12' },
  },
  ufo: {
    rows: ['....cc....', '..ccCCcc..', '.mMMMMMMm.', 'mMrrMMrrMm', '.dddddddd.', '...y..y...'],
    palette: { c: '#38bdf8', C: '#bae6fd', m: '#475569', M: '#94a3b8', r: '#f43f5e', d: '#1e293b', y: '#fb7185' },
  },
  boat: {
    rows: ['....ww..', '...www..', '..wwww..', 'bbbbbbbb', '.bBBBBb.'],
    palette: { w: '#f8fafc', b: '#78350f', B: '#b45309' },
  },
  trophy: {
    rows: ['..yyyyyy..', 'yyYYYYYYyy', 'y.yYYYYy.y', '..yYYYYy..', '...yyyy...', '....yy....', '..yyyyyy..'],
    palette: { y: '#ca8a04', Y: '#fef08a' },
  },
  padlock: {
    rows: ['..rrrr..', '.r....r.', 'rRRRRRRr', 'rRRyyRRr', 'rRRyyRRr', 'rRRRRRRr'],
    palette: { r: '#fda4af', R: '#e11d48', y: '#fef08a' },
  },
  cracked_glass: {
    rows: ['.rrrrrr.', 'rRRkKRRr', 'rRRkRRRr', 'rRkKkRRr', 'rRRkRRRr', '.rrrrrr.'],
    palette: { r: '#9f1239', R: '#fb7185', k: '#fff1f2', K: '#ffe4e6' },
  },
  palm: {
    rows: ['..g...g..', '.gGg.gGg.', '..ggbgg..', '....b....', '....B....', '...bB....', '...bb....'],
    palette: { g: '#15803d', G: '#4ade80', b: '#78350f', B: '#b45309' },
  },
  vent: {
    rows: ['...oo....', '..oYYo...', '..dddd...', '.ddooodd.', 'dddMMdddd', '.ddddddd.'],
    palette: { o: '#f97316', Y: '#fef08a', d: '#334155', M: '#64748b' },
  },
  ice_crystal: {
    rows: ['...w....', '..cCw...', '.cCCWc..', '.cCWCc..', '..cCc...', '..ccc...'],
    palette: { w: '#ffffff', W: '#e0f2fe', C: '#7dd3fc', c: '#0284c7' },
  },
  shroom: {
    rows: ['..pppp..', '.pPppPp.', 'ppPPgPpp', '..wWWw..', '...ww...', '..wwww..'],
    palette: { p: '#7e22ce', P: '#c084fc', g: '#4ade80', w: '#cbd5e1', W: '#f8fafc' },
  },
  crate: {
    rows: ['.yyyyyy.', 'yBbbbbBy', 'ybYYYYby', 'ybyBBYby', 'ybYYYYby', 'yBbbbbBy', '.yyyyyy.'],
    palette: { y: '#fde047', Y: '#f59e0b', b: '#78350f', B: '#b45309' },
  },
  bottle: {
    rows: ['...bb...', '...cc...', '..cWWc..', '.cWccWc.', '.cWWWWc.', '..cccc..'],
    palette: { b: '#b45309', c: '#2dd4bf', W: '#ecfeff' },
  },
  core: {
    rows: ['..oooo..', '.oYYYYo.', 'oYooooYo', 'oYoWWoYo', '.oYYYYo.', '..oooo..'],
    palette: { o: '#ea580c', Y: '#facc15', W: '#ffffff' },
  },
  spore_pod: {
    rows: ['..gggg..', '.gppppg.', 'gpGGGGpg', 'gpGppGpg', '.gppppg.', '..gggg..'],
    palette: { g: '#4ade80', G: '#86efac', p: '#9333ea' },
  },
  flask: {
    rows: ['..wwww..', '...ww...', '..wccw..', '.wcCCcw.', 'wcCCCCcw', '.wwwwww.'],
    palette: { w: '#e2e8f0', c: '#0ea5e9', C: '#67e8f9' },
  },
  map_icon: {
    rows: ['.ggbbgg.', 'gGGbbGGg', 'gGbbbbGg', 'gGGbbGGg', '.ggbbgg.'],
    palette: { g: '#22c55e', G: '#86efac', b: '#0284c7' },
  },
  mountain_rock: {
    rows: ['...ww...', '..wWWw..', '.mMMMMm.', 'mMMmmMMm', 'dmmmmmd.'],
    palette: { w: '#e2e8f0', W: '#f8fafc', m: '#64748b', M: '#94a3b8', d: '#334155' },
  },
  wheat: {
    rows: ['.y..y...', 'yY.yY.y.', '.y..y.Y.', '.g..g.g.', '.gggggg.'],
    palette: { y: '#ca8a04', Y: '#fde047', g: '#65a30d' },
  },
  cactus: {
    rows: ['..gg....', '.gGg..g.', 'ggGg.gGg', 'g.gGgG.g', '..gGGg..', '..gGGg..'],
    palette: { g: '#15803d', G: '#4ade80' },
  },
};

export const DROPPER_SPRITES: Record<DropperId, PixelSprite> = {
  black_obelisk: { rows: ['..xx..','.xyyx.','.xyyx.','.xyyx.','.xyyx.','xyyyyx','xxxxxx'], palette: { x: '#291c42', y: '#c084fc' } },
  seed_life: {
    rows: ['...gg...', '..gGGg..', '..gGGg..', '...ss...', '..ssss..', '..tttt..', '..b..b..'],
    palette: { g: '#15803d', G: '#86efac', s: '#fde68a', t: '#4ade80', b: '#78350f' },
  },
  rain_grain: {
    rows: ['..cccc..', '.cCCCCc.', 'cCCCCCCc', '.cccccc.', '.b..y.b.', 'b..yY..b', '...y....'],
    palette: { c: '#0284c7', C: '#7dd3fc', b: '#38bdf8', y: '#eab308', Y: '#fef08a' },
  },
  heat_flame: {
    rows: ['...y....', '..oYo...', '.rOYYr..', '.rOOOr..', '..rOr...', '..ooo...', '.rOOOr..'],
    palette: { y: '#fef9c3', Y: '#fde047', o: '#fb923c', O: '#f97316', r: '#dc2626' },
  },
  chill: {
    rows: ['...cc...', '.c.cC.c.', '..cCCc..', 'ccCWWCcc', '..cCCc..', '.c.cC.c.', '...cc...'],
    palette: { c: '#0284c7', C: '#67e8f9', W: '#ecfeff' },
  },
  olive_pact: {
    rows: ['....gg..', '...gGGg.', '..gg.gG.', '.gGGb...', 'gGGb....', '..b.....', '.b......'],
    palette: { g: '#4d7c0f', G: '#a3e635', b: '#d9f99d' },
  },
  eraser: {
    rows: ['...pppp.', '..pPPPPp', '.pPPbbPp', 'pPPbbbbp', 'pPbbbbp.', '.pppppp.'],
    palette: { p: '#ec4899', P: '#f9a8d4', b: '#e2e8f0' },
  },
  forge_tech: {
    rows: ['..mmmm..', '.mMMMMm.', 'mMMwwMMm', '..dddd..', '...dd...', '..dddd..', '.ddmmdd.'],
    palette: { m: '#64748b', M: '#cbd5e1', w: '#f8fafc', d: '#334155' },
  },
  war_horn: {
    rows: ['.....rr.', '....rRRr', '...yYrRr', '..yYYrr.', '.yYYy...', 'yYy.....', 'yy......'],
    palette: { r: '#b91c1c', R: '#ef4444', y: '#ca8a04', Y: '#fde047' },
  },
  hero_bless: {
    rows: ['.y..y..y', '.yY.Y.Yy', '.yYYYYYy', '.yYrYrYy', '.yYYYYYy', '..yyyyy.', '........'],
    palette: { y: '#ca8a04', Y: '#fef08a', r: '#ef4444' },
  },
  bolt: {
    rows: ['....yy..', '...yYy..', '..yYy...', '.yYYYYy.', '...yYy..', '..yYy...', '.yy.....'],
    palette: { y: '#38bdf8', Y: '#fef08a' },
  },
  bridge: {
    rows: ['........', '...gg...', '..gGGg..', '.bBBBBb.', 'bBBggBBb', 'bbbbbbbb', 'cccccccc'],
    palette: { g: '#15803d', G: '#4ade80', b: '#78350f', B: '#d97706', c: '#38bdf8' },
  },
  quake_wave: {
    rows: ['..r..c..', '.rR.cCc.', 'rRkcCCCc', '.rkcCCc.', '..k..c..', '.k.cc...', 'k.......'],
    palette: { r: '#dc2626', R: '#f97316', k: '#fef08a', c: '#0284c7', C: '#7dd3fc' },
  },
  plague_mist: {
    rows: ['..gggg..', '.gGGGGg.', 'gGkkGGkg', 'gGGGGGGg', '.gGkkGg.', '..gggg..', '.g....g.'],
    palette: { g: '#3f6212', G: '#84cc16', k: '#0f172a' },
  },
  plague_phage: {
    rows: ['...cc...', '..cCCc..', 'ccCWWCcc', '..cCCc..', '...cc...', '..c..c..', '.c....c.'],
    palette: { c: '#0d9488', C: '#2dd4bf', W: '#f0fdfa' },
  },
  mutagen: {
    rows: ['..pppp..', '...pp...', '.pggggp.', 'pgGGGGgp', 'pgGppGgp', 'pgGGGGgp', '.pppppp.'],
    palette: { p: '#a855f7', g: '#15803d', G: '#4ade80' },
  },
  necropolis: CITIZEN_SPRITES.ghost,
  cyber_patch: {
    rows: ['..c..c..', '.dddddd.', 'cdMccMdc', 'cdMppMdc', 'cdMccMdc', '.dddddd.', '..c..c..'],
    palette: { c: '#38bdf8', d: '#1e1b4b', M: '#64748b', p: '#ec4899' },
  },
  monolith: BUILDING_SPRITES.monolith,
};

export function spriteForAchievementIcon(iconKey?: string): PixelSprite {
  switch (iconKey) {
    case 'flame':
      return DROPPER_SPRITES.seed_life;
    case 'borrow_fire':
      return DROPPER_SPRITES.hero_bless;
    case 'chimney':
      return DROPPER_SPRITES.forge_tech;
    case 'ghost_worker':
    case 'ghost_majority':
      return CITIZEN_SPRITES.ghost;
    case 'lightning':
      return DROPPER_SPRITES.bolt;
    case 'blueprint':
      return BUILDING_SPRITES.monolith;
    case 'lightbulb':
      return BUILDING_SPRITES.hut;
    case 'fan':
    case 'snowflake':
      return DROPPER_SPRITES.chill;
    case 'versus':
    case 'swords':
      return DROPPER_SPRITES.war_horn;
    case 'boat':
      return EXTRA_SPRITES.boat;
    case 'cracked_glass':
      return EXTRA_SPRITES.cracked_glass;
    case 'flask':
    case 'specimen':
      return DROPPER_SPRITES.plague_phage;
    case 'meteor':
      return DROPPER_SPRITES.quake_wave;
    case 'weather':
      return DROPPER_SPRITES.rain_grain;
    case 'mushroom':
    case 'mycelium':
      return CITIZEN_SPRITES.mutant;
    case 'cyborg':
      return CITIZEN_SPRITES.cyborg;
    case 'rumor':
      return DROPPER_SPRITES.war_horn;
    case 'padlock':
      return EXTRA_SPRITES.padlock;
    case 'map':
      return EXTRA_SPRITES.map_icon;
    case 'crate':
      return EXTRA_SPRITES.crate;
    default:
      return EXTRA_SPRITES.trophy;
  }
}
