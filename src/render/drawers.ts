import { BIOMES, getFactionBiomeStats } from '../core/biomes';
import {
  ACHIEVEMENTS,
  DROPPERS,
  LAB_UPGRADES,
  LAW_BY_ID,
  MAP_BY_ID,
  MAPS,
  META_UPGRADES,
  TECH_STAGE_NAMES,
} from '../core/config';
import { ENDING_LIST, ENDINGS } from '../core/dialogue';
import { getFactionName, getRelation, getRunMilestones } from '../core/ecosystem';
import type { GameEngine } from '../core/engine';
import type {
  AchievementBranch,
  DropperId,
  FactionId,
  LabUpgradeId,
  LawId,
  MapId,
  MetaUpgradeId,
} from '../core/types';
import type { Rect } from '../platform/adapter';
import { DROPPER_SPRITES, EXTRA_SPRITES, drawSprite, spriteForAchievementIcon } from './sprites';

export interface DrawerHitZones {
  backdropDismiss: Rect;
  closeBtn: Rect;
  // Miracles drawer
  miracleCatTabs: Array<{ page: 0 | 1 | 2 | 3; rect: Rect }>;
  miracleCards: Array<{ id: DropperId; rect: Rect }>;
  // Realm drawer
  realmTabs: Array<{ tab: 'biomes' | 'worlds'; rect: Rect }>;
  factionFocusCards: Array<{ faction: FactionId; rect: Rect }>;
  dishSlotBtns: Array<{ index: number; rect: Rect }>;
  addDishBtn: Rect;
  mapCards: Array<{ id: MapId; rect: Rect }>;
  mapRandomBtn: Rect;
  // Altar drawer
  altarTabs: Array<{ tab: 'run' | 'meta'; rect: Rect }>;
  labUpgradeCards: Array<{ id: LabUpgradeId; rect: Rect }>;
  metaUpgradeCards: Array<{ id: MetaUpgradeId; rect: Rect }>;
  // Chronicle drawer
  chronicleTabs: Array<{ tab: 'log' | 'ach' | 'endings'; rect: Rect }>;
  achBranchTabs: Array<{ branch: AchievementBranch; rect: Rect }>;
  achResetBtn: Rect;
  // Menu drawer
  menuMuteBtn: Rect;
  menuTutorialBtn: Rect;
  menuRestartBtn: Rect;
  // Inspector card
  inspectCloseBtn: Rect;
  inspectZoomBtn: Rect;
  inspectFollowBtn: Rect;
  // Modals
  eventChoices: Array<{ id: string; rect: Rect }>;
  lawCards: Array<{ id: LawId; rect: Rect }>;
  lawRerollBtn: Rect;
  endingRestartBtn: Rect;
  endingEndlessBtn: Rect;
  endingSwitchMapBtn: Rect;
  endingMetaBtn: Rect;
}

export const EMPTY_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };

export function createEmptyDrawerZones(): DrawerHitZones {
  return {
    backdropDismiss: { ...EMPTY_RECT },
    closeBtn: { ...EMPTY_RECT },
    miracleCatTabs: [],
    miracleCards: [],
    realmTabs: [],
    factionFocusCards: [],
    dishSlotBtns: [],
    addDishBtn: { ...EMPTY_RECT },
    mapCards: [],
    mapRandomBtn: { ...EMPTY_RECT },
    altarTabs: [],
    labUpgradeCards: [],
    metaUpgradeCards: [],
    chronicleTabs: [],
    achBranchTabs: [],
    achResetBtn: { ...EMPTY_RECT },
    menuMuteBtn: { ...EMPTY_RECT },
    menuTutorialBtn: { ...EMPTY_RECT },
    menuRestartBtn: { ...EMPTY_RECT },
    inspectCloseBtn: { ...EMPTY_RECT },
    inspectZoomBtn: { ...EMPTY_RECT },
  inspectFollowBtn: { ...EMPTY_RECT },
    eventChoices: [],
    lawCards: [],
    lawRerollBtn: { ...EMPTY_RECT },
    endingRestartBtn: { ...EMPTY_RECT },
    endingEndlessBtn: { ...EMPTY_RECT },
    endingSwitchMapBtn: { ...EMPTY_RECT },
    endingMetaBtn: { ...EMPTY_RECT },
  };
}

const MIRACLE_TAGS: Record<DropperId, string> = {
  black_obelisk: '跃迁',
  seed_life: '播撒先民',
  rain_grain: '降雨补粮',
  heat_flame: '升温助锻',
  chill: '降温灭火',
  olive_pact: '缔盟合流',
  eraser: '精准抹除',
  forge_tech: '铁炉跃迁',
  war_horn: '吹角出征',
  hero_bless: '点化英杰',
  bolt: '天雷淬体',
  bridge: '移山造陆',
  quake_wave: '地震海啸',
  plague_mist: '散布疫雾',
  plague_phage: '神愈免疫',
  mutagen: '秘境孢子',
  necropolis: '招魂冥火',
  cyber_patch: '天工机芯',
  monolith: '万世奇观',
};

const QUICK_COMBOS: Array<{ icon: string; name: string; tip: string; color: string }> = [
  { icon: '🕊×2', name: '文明合流', tip: '异群系盟友信任满或再滴[盟约]→融合双系优点', color: '#fde047' },
  { icon: '✋拖', name: '跨群系碰撞', tip: '空手把英雄/机械/异域族人拖入他邦触发奇遇', color: '#38bdf8' },
  { icon: '🔥+⚒', name: '烈焰助锻', tip: '在篝火或铁炉旁放[烈焰]→加速跨入铁器蒸汽', color: '#f97316' },
  { icon: '🌋🌊', name: '改写地形', tip: '[震浪]滴陆地裂峡谷出矿，滴海面掀海啸淹岸', color: '#fb7185' },
];

export function drawGlassPanel(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  accent = '#38bdf8',
  bg = 'rgba(10, 15, 28, 0.94)',
): void {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.beginPath();
  roundRectPath(ctx, r.x, r.y, r.width, r.height, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Crisp Lightracer top hairline accent
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(r.x + 14, r.y + 1, Math.max(0, r.width - 28), 2);
  ctx.restore();
}

export function drawGlassCard(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  bg = 'rgba(19, 28, 46, 0.9)',
  border = 'rgba(100, 116, 139, 0.42)',
): void {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.beginPath();
  roundRectPath(ctx, r.x, r.y, r.width, r.height, 7);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number,
): void {
  const rr = Math.min(rad, w * 0.5, h * 0.5);
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function isTrailPunct(ch: string): boolean {
  return '，。！？、；：）】》」』.,!?;:'.includes(ch);
}

export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  maxLines = 2,
): number {
  let line = '';
  let cy = y;
  let lines = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line.length > 0 && !isTrailPunct(ch)) {
      ctx.fillText(line, x, cy);
      cy += lineH;
      lines += 1;
      if (lines >= maxLines) return cy;
      line = ch;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

/**
 * Splits compact effect summaries into colored data pills (Lightracer style) so players scan choices in <1s!
 */
function drawEffectPills(ctx: CanvasRenderingContext2D, summary: string, x: number, y: number, maxW: number): void {
  const rawTokens = summary
    .split(/[·，、,；;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  let cx = x;
  ctx.font = 'bold 9px system-ui, sans-serif';
  for (const tok of rawTokens) {
    const label = tok.length > 11 ? `${tok.slice(0, 10)}…` : tok;
    const pw = Math.min(maxW, Math.ceil(ctx.measureText(label).width) + 10);
    if (cx + pw > x + maxW && cx > x) break;

    let fg = '#cbd5e1';
    let bg = 'rgba(30,41,59,0.9)';
    let bd = 'rgba(100,116,139,0.45)';
    if (/[★金]|融合|双群系|双色|英杰|奇观/.test(label)) {
      fg = '#fde047';
      bg = 'rgba(113,63,18,0.35)';
      bd = 'rgba(250,204,21,0.5)';
    } else if (/宣战|开战|叛|怨\+|粮-|★-|饥|疫|火|裂|崩/.test(label)) {
      fg = '#fda4af';
      bg = 'rgba(136,19,55,0.35)';
      bd = 'rgba(244,63,94,0.5)';
    } else if (/盟|和|粮\+|🌾|愈|灭|怨-|科技|蒸汽|◈/.test(label)) {
      fg = '#86efac';
      bg = 'rgba(20,83,45,0.38)';
      bd = 'rgba(74,222,128,0.5)';
    }

    drawGlassCard(ctx, { x: cx, y, width: pw, height: 16 }, bg, bd);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx + pw / 2, y + 11.5);
    cx += pw + 4;
  }
  ctx.textAlign = 'left';
}

function drawDrawerHeader(
  ctx: CanvasRenderingContext2D,
  panel: Rect,
  title: string,
  subtitle: string,
  accent: string,
  zones: DrawerHitZones,
): void {
  drawGlassPanel(ctx, panel, accent);
  const closeR: Rect = { x: panel.x + panel.width - 34, y: panel.y + 8, width: 24, height: 22 };
  zones.closeBtn = closeR;

  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  const titleMaxW = subtitle ? Math.floor((panel.width - 56) * 0.48) : panel.width - 56;
  ctx.fillText(title, panel.x + 14, panel.y + 22, titleMaxW);

  if (subtitle) {
    ctx.font = 'bold 9.5px ui-monospace, system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(subtitle, closeR.x - 10, panel.y + 21.5, Math.floor((panel.width - 56) * 0.52));
    ctx.textAlign = 'left';
  }

  drawGlassCard(ctx, closeR, 'rgba(30,41,59,0.9)', 'rgba(148,163,184,0.4)');
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.fillText('✕', closeR.x + 12, closeR.y + 15);
  ctx.textAlign = 'left';
}

/**
 * Renders whichever secondary slide-up drawer is currently active (leaving the live world visible above!)
 */
export function drawActiveDrawer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  w: number,
  h: number,
  bottomBarY: number,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  const drawer = st.activeDrawer;
  if (drawer === 'none') return;

  // Light semi-transparent backdrop above drawer so the world stays alive & tapping above dismisses drawer
  const drawerH =
    drawer === 'miracles'
      ? 236
      : drawer === 'menu'
        ? 290
        : Math.min(430, Math.max(300, h - 180));
  const panel: Rect = {
    x: 8,
    y: Math.max(54, bottomBarY - drawerH - 6),
    width: w - 16,
    height: Math.min(drawerH, bottomBarY - 60),
  };

  ctx.fillStyle = 'rgba(4, 8, 16, 0.36)';
  ctx.fillRect(0, 0, w, bottomBarY);
  zones.backdropDismiss = { x: 0, y: 0, width: w, height: panel.y };

  if (drawer === 'miracles') drawMiraclesDrawer(ctx, engine, panel, zones);
  else if (drawer === 'realm') drawRealmDrawer(ctx, engine, panel, zones);
  else if (drawer === 'altar') drawAltarDrawer(ctx, engine, panel, zones);
  else if (drawer === 'chronicle') drawChronicleDrawer(ctx, engine, panel, zones);
  else if (drawer === 'menu') drawMenuDrawer(ctx, engine, panel, zones);
}

function drawMiraclesDrawer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  panel: Rect,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  drawDrawerHeader(ctx, panel, '💧 神迹滴管', `★${Math.floor(st.faith)}`, '#38bdf8', zones);

  const cats: Array<{ page: 0 | 1 | 2 | 3; label: string }> = [
    { page: 0, label: '创生·天象' },
    { page: 1, label: '征战·地貌' },
    { page: 2, label: '异变·奇观' },
    { page: 3, label: '跃迁' },
  ];
  const tabY = panel.y + 34;
  const tabW = Math.floor((panel.width - 28 - (cats.length - 1) * 5) / cats.length);
  zones.miracleCatTabs = [];
  for (let i = 0; i < cats.length; i++) {
    const r: Rect = { x: panel.x + 14 + i * (tabW + 5), y: tabY, width: tabW, height: 22 };
    zones.miracleCatTabs.push({ page: cats[i].page, rect: r });
    const active = st.dockPage === cats[i].page;
    drawGlassCard(ctx, r, active ? 'rgba(14,116,144,0.48)' : 'rgba(15,23,42,0.75)', active ? '#38bdf8' : 'rgba(71,85,105,0.45)');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = active ? '#e0f2fe' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(cats[i].label, r.x + r.width / 2, r.y + 14.5);
  }
  ctx.textAlign = 'left';

  const startIdx = st.dockPage * 6;
  const list = DROPPERS.slice(startIdx, startIdx + 6);
  const cols = 3;
  const gap = 7;
  const cardW = Math.floor((panel.width - 28 - gap * (cols - 1)) / cols);
  const cardH = 74;
  const gridY = tabY + 30;
  zones.miracleCards = [];

  for (let i = 0; i < list.length; i++) {
    const dr = list[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const r: Rect = {
      x: panel.x + 14 + col * (cardW + gap),
      y: gridY + row * (cardH + gap),
      width: cardW,
      height: cardH,
    };
    zones.miracleCards.push({ id: dr.id, rect: r });

    const unlocked = engine.isDropperUnlocked(dr.id);
    const selected = st.selectedDropper === dr.id;
    const cost = engine.getDropperCost(dr.id);
    const canAfford = st.faith >= cost;
    const cd = st.dropperCooldowns[dr.id] || 0;

    drawGlassCard(
      ctx,
      r,
      selected ? 'rgba(56,189,248,0.22)' : unlocked ? 'rgba(18,27,44,0.92)' : 'rgba(11,16,28,0.75)',
      selected ? '#38bdf8' : unlocked ? (canAfford ? 'rgba(100,116,139,0.55)' : 'rgba(244,63,94,0.4)') : 'rgba(51,65,85,0.45)',
    );

    if (unlocked) {
      drawSprite(ctx, `dr_${dr.id}`, DROPPER_SPRITES[dr.id], r.x + 22, r.y + 24, 2.35, true);
    } else {
      drawSprite(ctx, 'padlock', EXTRA_SPRITES.padlock, r.x + 22, r.y + 24, 2.1, true);
    }

    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = unlocked ? '#f8fafc' : '#64748b';
    ctx.fillText(dr.shortName, r.x + 40, r.y + 21);

    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillStyle = unlocked ? (canAfford ? '#fde047' : '#fda4af') : '#64748b';
    ctx.fillText(unlocked ? (cd > 0 ? `${cd.toFixed(0)}s` : `★${cost}`) : '未解锁', r.x + 40, r.y + 35);

    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = unlocked ? '#94a3b8' : '#475569';
    ctx.textAlign = 'center';
    ctx.fillText(MIRACLE_TAGS[dr.id], r.x + r.width / 2, r.y + 62);
    ctx.textAlign = 'left';
  }
}

function drawRealmDrawer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  panel: Rect,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  const d = engine.activeDish();
  const mapCfg = MAP_BY_ID[st.mapId];
  drawDrawerHeader(ctx, panel, '🗺 疆域与群系', mapCfg.name, '#4ade80', zones);

  const tabY = panel.y + 34;
  const tabW = Math.floor((panel.width - 34) / 2);
  zones.realmTabs = [
    { tab: 'biomes', rect: { x: panel.x + 14, y: tabY, width: tabW, height: 22 } },
    { tab: 'worlds', rect: { x: panel.x + 20 + tabW, y: tabY, width: tabW, height: 22 } },
  ];
  for (const t of zones.realmTabs) {
    const active = st.realmDrawerTab === t.tab;
    drawGlassCard(ctx, t.rect, active ? 'rgba(21,128,61,0.45)' : 'rgba(15,23,42,0.75)', active ? '#4ade80' : 'rgba(71,85,105,0.45)');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = active ? '#dcfce7' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(t.tab === 'biomes' ? '🌲 群系族群与外交' : '🌍 多世界与切换地形', t.rect.x + t.rect.width / 2, t.rect.y + 14.5);
  }
  ctx.textAlign = 'left';

  if (st.realmDrawerTab === 'biomes') {
    const actFacs = engine.terrain.activeFactions;
    const cardH = Math.min(68, Math.floor((panel.height - 80) / Math.max(1, actFacs.length)) - 6);
    let cy = tabY + 30;
    zones.factionFocusCards = [];

    for (const fac of actFacs) {
      const r: Rect = { x: panel.x + 14, y: cy, width: panel.width - 28, height: cardH };
      zones.factionFocusCards.push({ faction: fac, rect: r });
      const alive = d.factionAlive[fac];
      const fInfo = mapCfg.factions.find((f) => f.id === fac);
      const bio = getFactionBiomeStats(d, fac);
      const bCfg = BIOMES[bio.biome];
      const pop = d.citizens.filter((c) => c.faction === fac).length;
      const food = Math.round(d.factionFood[fac] ?? 0);
      const tech = TECH_STAGE_NAMES[d.factionTech[fac] ?? 0];

      drawGlassCard(
        ctx,
        r,
        alive ? 'rgba(18,27,44,0.92)' : 'rgba(12,16,26,0.6)',
        bio.fusion ? '#fde047' : alive ? bCfg.color : 'rgba(51,65,85,0.4)',
      );

      // Left biome / fusion badge
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = alive ? '#f8fafc' : '#64748b';
      const title = bio.fusion
        ? `${bio.fusion.icon} ${fInfo?.name ?? fac} · ${bio.fusion.name}`
        : `${bCfg.icon} ${fInfo?.name ?? fac} · ${bCfg.shortName}`;
      ctx.fillText(title, r.x + 10, r.y + 18);

      // Right quick diplomacy status pill
      const allies = actFacs.filter((o) => o !== fac && d.factionAlive[o] && getRelation(d, fac, o) === 'allied');
      const atWar = actFacs.some((o) => o !== fac && d.factionAlive[o] && getRelation(d, fac, o) === 'war');
      const badgeTxt = !alive ? '已灭' : atWar ? '⚔交战' : bio.fusion ? '👑已合流' : allies.length > 0 ? `🕊盟×${allies.length}` : '中立';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = !alive ? '#64748b' : atWar ? '#fda4af' : bio.fusion ? '#fde047' : allies.length > 0 ? '#86efac' : '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(badgeTxt, r.x + r.width - 10, r.y + 18);
      ctx.textAlign = 'left';

      // Compact trait + stats line
      ctx.font = '9.5px system-ui, sans-serif';
      ctx.fillStyle = bio.fusion ? '#fef08a' : '#94a3b8';
      const tagStr = bio.fusion ? bio.fusion.traitBadge : `${bCfg.personalityTag} · ${tech}`;
      ctx.fillText(`${tagStr}   👥${pop}  🌾${food}  ⚔${Math.round(bio.combatMult * 100)}%`, r.x + 10, r.y + 36);

      // Compact aggression & tech bars
      if (cardH >= 56) {
        const bw = 64;
        ctx.font = '8.5px system-ui, sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText('好战', r.x + 10, r.y + 52);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(r.x + 32, r.y + 46, bw, 5);
        ctx.fillStyle = bio.aggression >= 0.65 ? '#ef4444' : '#f59e0b';
        ctx.fillRect(r.x + 32, r.y + 46, Math.round(bw * bio.aggression), 5);

        ctx.fillStyle = '#64748b';
        ctx.fillText('科技', r.x + 108, r.y + 52);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(r.x + 130, r.y + 46, bw, 5);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(r.x + 130, r.y + 46, Math.round(bw * Math.min(1, (d.factionTechXp[fac] ?? 0) / 300)), 5);

        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'right';
        ctx.fillText('点此聚焦 ▸', r.x + r.width - 10, r.y + 52);
        ctx.textAlign = 'left';
      }

      cy += cardH + 6;
    }
  } else {
    // Multi-world slots + Map selector
    let cy = tabY + 30;
    zones.dishSlotBtns = [];
    let sx = panel.x + 14;
    const slotWidth = Math.min(78, Math.floor((panel.width - 28) / Math.max(3, st.dishes.length)) - 5);
    for (let i = 0; i < st.dishes.length; i++) {
      const slot = st.dishes[i];
      const r: Rect = { x: sx, y: cy, width: slotWidth, height: 26 };
      zones.dishSlotBtns.push({ index: i, rect: r });
      const active = i === st.activeDishIndex;
      drawGlassCard(ctx, r, active ? 'rgba(14,116,144,0.5)' : 'rgba(15,23,42,0.8)', active ? '#38bdf8' : 'rgba(71,85,105,0.45)');
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = active ? '#e0f2fe' : '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.fillText(`#${i + 1} ${MAP_BY_ID[slot.mapId].shortName}`, r.x + r.width / 2, r.y + 16.5, r.width - 7);
      sx += slotWidth + 5;
    }
    if (st.dishes.length < 3) {
      const cost = engine.getNewDishCost();
      const addR: Rect = { x: sx, y: cy, width: 84, height: 26 };
      zones.addDishBtn = addR;
      drawGlassCard(ctx, addR, st.faith >= cost ? 'rgba(20,83,45,0.45)' : 'rgba(15,23,42,0.7)', st.faith >= cost ? '#4ade80' : 'rgba(71,85,105,0.4)');
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = st.faith >= cost ? '#86efac' : '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText(`+新世界 ★${cost}`, addR.x + addR.width / 2, addR.y + 16.5);
    } else {
      zones.addDishBtn = { ...EMPTY_RECT };
    }
    ctx.textAlign = 'left';

    cy += 34;
    const randR: Rect = { x: panel.x + 14, y: cy, width: panel.width - 28, height: 24 };
    zones.mapRandomBtn = randR;
    drawGlassCard(ctx, randR, 'rgba(30,58,138,0.45)', '#38bdf8');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#bae6fd';
    ctx.textAlign = 'center';
    ctx.fillText('🎲 随机进入新世界（自动混搭多自然群系）', randR.x + randR.width / 2, randR.y + 15.5);
    ctx.textAlign = 'left';

    cy += 30;
    const cols = 2;
    const gap = 6;
    const cw = Math.floor((panel.width - 28 - gap) / cols);
    const ch = Math.min(58, Math.floor((panel.y + panel.height - cy - 12) / 3) - gap);
    zones.mapCards = [];
    for (let i = 0; i < MAPS.length; i++) {
      const m = MAPS[i];
      const r: Rect = {
        x: panel.x + 14 + (i % cols) * (cw + gap),
        y: cy + Math.floor(i / cols) * (ch + gap),
        width: cw,
        height: ch,
      };
      zones.mapCards.push({ id: m.id, rect: r });
      const cur = m.id === st.mapId;
      drawGlassCard(ctx, r, cur ? 'rgba(14,116,144,0.32)' : 'rgba(18,27,44,0.9)', cur ? '#38bdf8' : 'rgba(71,85,105,0.45)');
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillStyle = cur ? '#e0f2fe' : '#f8fafc';
      ctx.fillText(m.name, r.x + 8, r.y + 17);
      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle = m.accentColor;
      ctx.fillText(m.topologyTag, r.x + 8, r.y + 32);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(m.playHint, r.x + 8, r.y + 46, r.width - 16);
    }
  }
}

function drawAltarDrawer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  panel: Rect,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  drawDrawerHeader(ctx, panel, '⛩ 神迹圣坛', `★${Math.floor(st.faith)}  ✨${st.labPoints}`, '#fde047', zones);

  const tabY = panel.y + 34;
  const tabW = Math.floor((panel.width - 34) / 2);
  zones.altarTabs = [
    { tab: 'run', rect: { x: panel.x + 14, y: tabY, width: tabW, height: 22 } },
    { tab: 'meta', rect: { x: panel.x + 20 + tabW, y: tabY, width: tabW, height: 22 } },
  ];
  for (const t of zones.altarTabs) {
    const active = st.upgradeModalTab === t.tab;
    drawGlassCard(ctx, t.rect, active ? 'rgba(161,98,7,0.42)' : 'rgba(15,23,42,0.75)', active ? '#fde047' : 'rgba(71,85,105,0.45)');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = active ? '#fef08a' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(t.tab === 'run' ? '本局强化 ★' : '跨局永久遗珍 ✨', t.rect.x + t.rect.width / 2, t.rect.y + 14.5);
  }
  ctx.textAlign = 'left';

  const cy = tabY + 30;
  const cols = 2;
  const gap = 7;
  const cw = Math.floor((panel.width - 28 - gap) / cols);
  const ch = Math.min(76, Math.floor((panel.y + panel.height - cy - 12) / 3) - gap);
  zones.labUpgradeCards = [];
  zones.metaUpgradeCards = [];

  if (st.upgradeModalTab === 'run') {
    for (let i = 0; i < LAB_UPGRADES.length; i++) {
      const u = LAB_UPGRADES[i];
      const r: Rect = {
        x: panel.x + 14 + (i % cols) * (cw + gap),
        y: cy + Math.floor(i / cols) * (ch + gap),
        width: cw,
        height: ch,
      };
      zones.labUpgradeCards.push({ id: u.id, rect: r });
      const lv = st.labUpgrades[u.id] || 0;
      const maxed = lv >= u.maxLevel;
      const cost = engine.getLabUpgradeCost(u.id);
      const can = !maxed && st.faith >= cost;

      drawGlassCard(ctx, r, can ? 'rgba(20,40,34,0.92)' : 'rgba(18,27,44,0.88)', can ? '#4ade80' : 'rgba(71,85,105,0.45)');
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(u.shortName, r.x + 8, r.y + 17);
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      ctx.fillStyle = maxed ? '#4ade80' : can ? '#fde047' : '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(maxed ? 'MAX' : `★${cost}`, r.x + r.width - 8, r.y + 17);
      ctx.textAlign = 'left';

      // Level pips
      for (let p = 0; p < u.maxLevel; p++) {
        ctx.fillStyle = p < lv ? u.color : '#1e293b';
        ctx.fillRect(r.x + 8 + p * 10, r.y + 24, 7, 3.5);
      }
      ctx.font = '8.5px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      drawWrappedText(ctx, u.desc, r.x + 8, r.y + 42, r.width - 16, 12, 2);
    }
  } else {
    for (let i = 0; i < META_UPGRADES.length; i++) {
      const m = META_UPGRADES[i];
      const r: Rect = {
        x: panel.x + 14 + (i % cols) * (cw + gap),
        y: cy + Math.floor(i / cols) * (ch + gap),
        width: cw,
        height: ch,
      };
      zones.metaUpgradeCards.push({ id: m.id, rect: r });
      const lv = st.metaUpgrades[m.id] || 0;
      const maxed = lv >= m.maxLevel;
      const cost = engine.getMetaUpgradeCost(m.id);
      const can = !maxed && st.labPoints >= cost;

      drawGlassCard(ctx, r, can ? 'rgba(56,36,80,0.88)' : 'rgba(18,27,44,0.88)', can ? '#e879f9' : 'rgba(71,85,105,0.45)');
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(m.shortName, r.x + 8, r.y + 17);
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      ctx.fillStyle = maxed ? '#e879f9' : can ? '#fde047' : '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(maxed ? 'MAX' : `✨${cost}`, r.x + r.width - 8, r.y + 17);
      ctx.textAlign = 'left';

      for (let p = 0; p < m.maxLevel; p++) {
        ctx.fillStyle = p < lv ? m.color : '#1e293b';
        ctx.fillRect(r.x + 8 + p * 10, r.y + 24, 7, 3.5);
      }
      ctx.font = '8.5px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      drawWrappedText(ctx, m.desc, r.x + 8, r.y + 42, r.width - 16, 12, 2);
    }
  }
}

function drawChronicleDrawer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  panel: Rect,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  drawDrawerHeader(
    ctx,
    panel,
    '📜 文明史志',
    `成就 ${st.unlockedAchievements.length}/${ACHIEVEMENTS.length} · 结局 ${st.endingsSeen.length}/${ENDING_LIST.length}`,
    '#c084fc',
    zones,
  );

  const tabY = panel.y + 34;
  const tabW = Math.floor((panel.width - 28 - 10) / 3);
  const tabs: Array<{ tab: 'log' | 'ach' | 'endings'; label: string }> = [
    { tab: 'log', label: '编年史' },
    { tab: 'ach', label: '成就树' },
    { tab: 'endings', label: '14结局馆' },
  ];
  zones.chronicleTabs = [];
  for (let i = 0; i < tabs.length; i++) {
    const r: Rect = { x: panel.x + 14 + i * (tabW + 5), y: tabY, width: tabW, height: 22 };
    zones.chronicleTabs.push({ tab: tabs[i].tab, rect: r });
    const active = st.chronicleDrawerTab === tabs[i].tab;
    drawGlassCard(ctx, r, active ? 'rgba(107,33,168,0.45)' : 'rgba(15,23,42,0.75)', active ? '#c084fc' : 'rgba(71,85,105,0.45)');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = active ? '#f3e8ff' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(tabs[i].label, r.x + r.width / 2, r.y + 14.5);
  }
  ctx.textAlign = 'left';

  zones.achBranchTabs = [];
  zones.achResetBtn = { ...EMPTY_RECT };

  if (st.chronicleDrawerTab === 'log') {
    const route = engine.getCivRouteActive();
    let cy = tabY + 28;
    drawGlassCard(ctx, { x: panel.x + 14, y: cy, width: panel.width - 28, height: 34 }, 'rgba(18,27,44,0.9)', route.color);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = route.color;
    ctx.fillText(`当前路线：${route.routeName}`, panel.x + 22, cy + 14);
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(route.detail, panel.x + 22, cy + 27, panel.width - 44);
    cy += 42;

    const maxRows = Math.floor((panel.y + panel.height - cy - 10) / 24);
    const logs = st.chronicleLog.slice(0, Math.max(4, maxRows));
    for (const entry of logs) {
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.fillStyle = '#64748b';
      ctx.fillText(`Y${entry.year}`, panel.x + 16, cy + 12);
      ctx.font = '9.5px system-ui, sans-serif';
      ctx.fillStyle =
        entry.tone === 'danger' ? '#fda4af' : entry.tone === 'good' ? '#86efac' : entry.tone === 'warn' ? '#fde047' : '#cbd5e1';
      ctx.fillText(entry.text, panel.x + 44, cy + 12, panel.width - 60);
      cy += 22;
    }
  } else if (st.chronicleDrawerTab === 'ach') {
    const branches: Array<{ b: AchievementBranch; label: string }> = [
      { b: 'evolve', label: '演进' },
      { b: 'rivalry', label: '征战' },
      { b: 'mutate', label: '奇变' },
      { b: 'rebel', label: '史诗' },
    ];
    const bw = Math.floor((panel.width - 28 - 12) / 4);
    const by = tabY + 28;
    for (let i = 0; i < branches.length; i++) {
      const r: Rect = { x: panel.x + 14 + i * (bw + 4), y: by, width: bw, height: 20 };
      zones.achBranchTabs.push({ branch: branches[i].b, rect: r });
      const active = st.achBranchTab === branches[i].b;
      drawGlassCard(ctx, r, active ? 'rgba(56,189,248,0.28)' : 'rgba(15,23,42,0.75)', active ? '#38bdf8' : 'rgba(71,85,105,0.4)');
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = active ? '#e0f2fe' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.fillText(branches[i].label, r.x + bw / 2, r.y + 13.5);
    }
    ctx.textAlign = 'left';

    const items = ACHIEVEMENTS.filter((a) => a.branch === st.achBranchTab);
    const cols = 2;
    const gap = 5;
    const cw = Math.floor((panel.width - 28 - gap) / cols);
    const listY = by + 26;
    const availH = panel.y + panel.height - listY - 30;
    const rows = Math.max(1, Math.ceil(items.length / cols));
    const ch = Math.min(48, Math.max(36, Math.floor(availH / rows) - gap));

    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const unlocked = st.unlockedAchievements.includes(a.id);
      const r: Rect = {
        x: panel.x + 14 + (i % cols) * (cw + gap),
        y: listY + Math.floor(i / cols) * (ch + gap),
        width: cw,
        height: ch,
      };
      if (r.y + r.height > panel.y + panel.height - 26) break;
      drawGlassCard(
        ctx,
        r,
        unlocked ? (a.isChallenge ? 'rgba(88,28,135,0.45)' : 'rgba(20,54,42,0.55)') : 'rgba(15,23,42,0.75)',
        unlocked ? (a.isChallenge ? '#e879f9' : '#4ade80') : 'rgba(51,65,85,0.45)',
      );
      drawSprite(ctx, `ach_${a.iconKey}`, spriteForAchievementIcon(a.iconKey), r.x + 16, r.y + ch / 2, 1.8, true);
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = unlocked ? '#f8fafc' : '#64748b';
      ctx.fillText(a.title, r.x + 30, r.y + 15, cw - 34);
      ctx.font = '8px system-ui, sans-serif';
      ctx.fillStyle = unlocked ? '#cbd5e1' : '#475569';
      drawWrappedText(ctx, a.desc, r.x + 30, r.y + 27, cw - 34, 10, 2);
    }

    const resetR: Rect = { x: panel.x + panel.width - 108, y: panel.y + panel.height - 24, width: 94, height: 18 };
    zones.achResetBtn = resetR;
    drawGlassCard(ctx, resetR, st.confirmResetMeta ? 'rgba(136,19,55,0.7)' : 'rgba(30,41,59,0.8)', st.confirmResetMeta ? '#fb7185' : 'rgba(71,85,105,0.5)');
    ctx.font = '8.5px system-ui, sans-serif';
    ctx.fillStyle = st.confirmResetMeta ? '#fecdd3' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(st.confirmResetMeta ? '确认清空存档?' : '清空永久进度', resetR.x + resetR.width / 2, resetR.y + 12);
    ctx.textAlign = 'left';
  } else {
    // 14 Endings collector grid
    const cols = 2;
    const gap = 5;
    const cw = Math.floor((panel.width - 28 - gap) / cols);
    const listY = tabY + 28;
    const rows = Math.ceil(ENDING_LIST.length / cols);
    const ch = Math.min(44, Math.max(34, Math.floor((panel.y + panel.height - listY - 10) / rows) - gap));
    for (let i = 0; i < ENDING_LIST.length; i++) {
      const e = ENDING_LIST[i];
      const seen = st.endingsSeen.includes(e.id);
      const r: Rect = {
        x: panel.x + 14 + (i % cols) * (cw + gap),
        y: listY + Math.floor(i / cols) * (ch + gap),
        width: cw,
        height: ch,
      };
      if (r.y + r.height > panel.y + panel.height - 6) break;
      drawGlassCard(ctx, r, seen ? 'rgba(24,34,54,0.94)' : 'rgba(12,18,30,0.75)', seen ? e.color : 'rgba(51,65,85,0.45)');
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = seen ? e.color : '#64748b';
      ctx.fillText(seen ? e.title.replace('结局：', '') : `??? (${e.tag.split('·')[0].trim()})`, r.x + 8, r.y + 14, cw - 14);
      ctx.font = '8px system-ui, sans-serif';
      ctx.fillStyle = seen ? '#cbd5e1' : '#64748b';
      drawWrappedText(ctx, seen ? e.tag : e.hint, r.x + 8, r.y + 26, cw - 14, 10, 2);
    }
  }
}

function drawMenuDrawer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  panel: Rect,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  drawDrawerHeader(ctx, panel, '⚙ 系统与联动速查', 'v7.0', '#94a3b8', zones);

  const btnY = panel.y + 36;
  const bw = Math.floor((panel.width - 28 - 10) / 3);
  zones.menuMuteBtn = { x: panel.x + 14, y: btnY, width: bw, height: 32 };
  zones.menuTutorialBtn = { x: panel.x + 14 + bw + 5, y: btnY, width: bw, height: 32 };
  zones.menuRestartBtn = { x: panel.x + 14 + (bw + 5) * 2, y: btnY, width: bw, height: 32 };

  const btns = [
    { r: zones.menuMuteBtn, label: st.muted ? '🔇 音效关' : '🔊 音效开', col: '#38bdf8' },
    { r: zones.menuTutorialBtn, label: '📖 新手引导', col: '#fde047' },
    { r: zones.menuRestartBtn, label: '🔄 重开火山谷', col: '#fb7185' },
  ];
  for (const b of btns) {
    drawGlassCard(ctx, b.r, 'rgba(18,27,44,0.95)', b.col);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = b.col;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.r.x + b.r.width / 2, b.r.y + 20);
  }
  ctx.textAlign = 'left';

  let cy = btnY + 42;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('✨ 核心联动公式', panel.x + 14, cy);
  cy += 8;

  for (const c of QUICK_COMBOS) {
    const r: Rect = { x: panel.x + 14, y: cy, width: panel.width - 28, height: 38 };
    drawGlassCard(ctx, r, 'rgba(16,24,40,0.88)', 'rgba(71,85,105,0.45)');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = c.color;
    ctx.fillText(`${c.icon} ${c.name}`, r.x + 10, r.y + 15);
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(c.tip, r.x + 10, r.y + 30, r.width - 20);
    cy += 43;
  }
}

/**
 * Slim on-demand bottom Inspector Card when tapping a tribe or citizen in hand mode!
 */
export function drawInspectorCard(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  w: number,
  bottomBarY: number,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  const target = st.inspectTarget;
  zones.inspectFollowBtn = { ...EMPTY_RECT };
  if (!target || st.activeDrawer !== 'none' || st.activeEvent || st.pendingLawChoices.length > 0) {
    zones.inspectCloseBtn = { ...EMPTY_RECT };
    zones.inspectZoomBtn = { ...EMPTY_RECT };
    return;
  }

  const d = engine.activeDish();
  let fac: FactionId = 'alpha';
  let title = '';
  let sub = '';
  let thought = '';
  let focusX = 160;
  let focusY = 160;

  if (target.kind === 'citizen') {
    const c = d.citizens.find((x) => x.id === target.citizenId);
    if (!c) {
      st.inspectTarget = null;
      return;
    }
    fac = c.faction;
    const bio = getFactionBiomeStats(d, fac);
    const bCfg = BIOMES[bio.biome];
    const fName = MAP_BY_ID[d.mapId].factions.find((f) => f.id === fac)?.name ?? fac;
    title = c.legendName ? `👑 ${c.legendTitle}·${c.legendName}` : `${bCfg.icon} ${fName}${c.role === 'soldier' ? '战士' : '族人'}`;
    sub = `${bio.fusion ? bio.fusion.name : bCfg.shortName} · HP ${Math.round(c.hp)}/${c.maxHp} · ⚔${Math.round(bio.combatMult * 100)}%`;
    thought = bCfg.thoughts[Math.abs(Math.floor(c.bornAt * 7)) % bCfg.thoughts.length];
    focusX = c.x;
    focusY = c.y;
  } else {
    fac = target.faction;
    const bio = getFactionBiomeStats(d, fac);
    const bCfg = BIOMES[bio.biome];
    const fName = MAP_BY_ID[d.mapId].factions.find((f) => f.id === fac)?.name ?? fac;
    const pop = d.citizens.filter((c) => c.faction === fac).length;
    const food = Math.round(d.factionFood[fac] ?? 0);
    const tech = TECH_STAGE_NAMES[d.factionTech[fac] ?? 0];
    title = bio.fusion ? `${bio.fusion.icon} ${fName} · ${bio.fusion.name}` : `${bCfg.icon} ${fName}（${bCfg.shortName}）`;
    sub = `${tech} · 👥${pop} 🌾${food} · 好战${Math.round(bio.aggression * 100)}% ⚔${Math.round(bio.combatMult * 100)}%`;
    thought = bio.fusion ? `✨ 融合优势：${bio.fusion.traitBadge}` : `心声：${bCfg.thoughts[d.year % bCfg.thoughts.length]}`;
    const center = engine.terrain.factionCenters[fac];
    focusX = center.x;
    focusY = center.y;
  }

  const card: Rect = { x: 10, y: bottomBarY - 68, width: w - 20, height: 60 };
  const showFollow = target.kind === 'faction' && d.factionAlive[fac];
  const textWidth = card.width - (showFollow ? 157 : 96);
  const bio = getFactionBiomeStats(d, fac);
  drawGlassPanel(ctx, card, bio.fusion ? '#fde047' : BIOMES[bio.biome].color, 'rgba(10,16,30,0.92)');

  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(title, card.x + 12, card.y + 19, textWidth);

  ctx.font = '9.5px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(sub, card.x + 12, card.y + 36, textWidth);

  ctx.font = '9.5px system-ui, sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(thought, card.x + 12, card.y + 51, textWidth);

  const zoomR: Rect = { x: card.x + card.width - 76, y: card.y + 18, width: 42, height: 24 };
  const closeR: Rect = { x: card.x + card.width - 30, y: card.y + 18, width: 22, height: 24 };
  zones.inspectZoomBtn = zoomR;
  zones.inspectCloseBtn = closeR;

  drawGlassCard(ctx, zoomR, 'rgba(14,116,144,0.45)', '#38bdf8');
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.textAlign = 'center';
  ctx.fillText('🔍特写', zoomR.x + 21, zoomR.y + 15.5);

  if (showFollow) {
    const followR: Rect = { x: zoomR.x - 60, y: zoomR.y, width: 56, height: 24 };
    const following = d.followedFaction === fac;
    zones.inspectFollowBtn = followR;
    drawGlassCard(ctx, followR, following ? 'rgba(120,53,15,0.8)' : 'rgba(30,41,59,0.9)', following ? '#fde68a' : '#64748b');
    ctx.fillStyle = following ? '#fde68a' : '#cbd5e1';
    ctx.fillText(following ? '★ 已关注' : '☆ 关注', followR.x + 28, followR.y + 15.5);
  }

  drawGlassCard(ctx, closeR, 'rgba(30,41,59,0.9)', 'rgba(148,163,184,0.45)');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('✕', closeR.x + 11, closeR.y + 15.5);
  ctx.textAlign = 'left';

  // Keep reference to focus coords via data attached cleanly by engine when clicking zoom
  void focusX;
  void focusY;
}

/**
 * Lightracer-style Contrast Decision Modal for Events & Alliance Fusion!
 */
export function drawEventDecisionModal(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  w: number,
  h: number,
  zones: DrawerHitZones,
): void {
  const view = engine.getActiveEventView();
  if (!view) return;
  const st = engine.state;

  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, w, h);

  const cardW = Math.min(w - 24, 366);
  const choiceH = 54;
  const cardH = 104 + view.choices.length * (choiceH + 8) + (view.mapTwist ? 20 : 0);
  const box: Rect = { x: Math.floor((w - cardW) / 2), y: Math.floor((h - cardH) / 2), width: cardW, height: cardH };

  const isFusion = view.id === 'diplo_alliance_fusion';
  drawGlassPanel(ctx, box, isFusion ? '#fde047' : '#38bdf8', 'rgba(9, 15, 29, 0.96)');

  // Tag pill
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillStyle = isFusion ? '#fde047' : '#38bdf8';
  ctx.fillText(view.chainLabel ? `◆ ${view.chainLabel}` : '◆ 文明抉择', box.x + 14, box.y + 19);

  // Crisp Title
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(view.title, box.x + 14, box.y + 39, box.width - 28);

  // 1-line concise premise
  ctx.font = '10.5px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  let cy = drawWrappedText(ctx, view.desc, box.x + 14, box.y + 58, box.width - 28, 15, 2) + 4;

  if (view.mapTwist) {
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`🗺 ${view.mapTwist}`, box.x + 14, cy + 4, box.width - 28);
    cy += 18;
  }

  zones.eventChoices = [];
  for (let i = 0; i < view.choices.length; i++) {
    const ch = view.choices[i];
    const r: Rect = { x: box.x + 14, y: cy + i * (choiceH + 8), width: box.width - 28, height: choiceH };
    zones.eventChoices.push({ id: ch.id, rect: r });
    const canAfford = !ch.costFaith || st.faith >= ch.costFaith;
    drawGlassCard(
      ctx,
      r,
      canAfford ? (i === 0 ? 'rgba(20, 38, 62, 0.94)' : 'rgba(22, 28, 44, 0.92)') : 'rgba(15, 20, 32, 0.7)',
      canAfford ? (i === 0 ? (isFusion ? '#fde047' : '#38bdf8') : 'rgba(148,163,184,0.45)') : 'rgba(244,63,94,0.4)',
    );

    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillStyle = canAfford ? '#f8fafc' : '#64748b';
    ctx.fillText(ch.label, r.x + 12, r.y + 20, r.width - 70);

    if (ch.costFaith) {
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = canAfford ? '#fde047' : '#fda4af';
      ctx.textAlign = 'right';
      ctx.fillText(`★${ch.costFaith}`, r.x + r.width - 10, r.y + 20);
      ctx.textAlign = 'left';
    }

    drawEffectPills(ctx, ch.effectSummary, r.x + 12, r.y + 29, r.width - 24);
  }
}

/**
 * Lightracer-style Contextual Law Decree Modal
 */
export function drawLawDecisionModal(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  w: number,
  h: number,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  const ids = st.pendingLawChoices;
  if (ids.length === 0) return;

  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, w, h);

  const cardW = Math.min(w - 24, 366);
  const itemH = 74;
  const cardH = 88 + ids.length * (itemH + 8);
  const box: Rect = { x: Math.floor((w - cardW) / 2), y: Math.floor((h - cardH) / 2), width: cardW, height: cardH };

  drawGlassPanel(ctx, box, '#fde047', 'rgba(9, 15, 29, 0.96)');

  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('📜 颁布文明诏令（三选一）', box.x + 14, box.y + 25);

  const rerollCost = engine.getLawRerollCost();
  const rr: Rect = { x: box.x + box.width - 84, y: box.y + 10, width: 70, height: 22 };
  zones.lawRerollBtn = rr;
  drawGlassCard(ctx, rr, st.faith >= rerollCost ? 'rgba(30,58,138,0.5)' : 'rgba(15,23,42,0.7)', st.faith >= rerollCost ? '#38bdf8' : '#475569');
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.fillStyle = st.faith >= rerollCost ? '#bae6fd' : '#64748b';
  ctx.textAlign = 'center';
  ctx.fillText(`刷新 ★${rerollCost}`, rr.x + 35, rr.y + 14.5);
  ctx.textAlign = 'left';

  zones.lawCards = [];
  let cy = box.y + 44;
  for (const id of ids) {
    const law = LAW_BY_ID[id];
    const r: Rect = { x: box.x + 14, y: cy, width: box.width - 28, height: itemH };
    zones.lawCards.push({ id, rect: r });
    drawGlassCard(ctx, r, 'rgba(18, 28, 48, 0.94)', law.color);

    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(law.name, r.x + 12, r.y + 19);

    ctx.font = 'bold 8.5px system-ui, sans-serif';
    ctx.fillStyle = law.color;
    ctx.textAlign = 'right';
    ctx.fillText(law.tag, r.x + r.width - 10, r.y + 18);
    ctx.textAlign = 'left';

    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(law.desc, r.x + 12, r.y + 38, r.width - 24);

    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillStyle = '#86efac';
    ctx.fillText(`⚡ ${law.immediateEffect}`, r.x + 12, r.y + 57, r.width - 24);

    cy += itemH + 8;
  }
}

export function drawEndingSummaryModal(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  w: number,
  h: number,
  zones: DrawerHitZones,
): void {
  const st = engine.state;
  const ending = st.ending ? ENDINGS[st.ending] : ENDINGS.extinction;

  ctx.fillStyle = 'rgba(4, 8, 16, 0.84)';
  ctx.fillRect(0, 0, w, h);

  const cw = Math.min(w - 28, 354);
  const legacy = engine.nextRunLegacy;
  const dish = engine.activeDish();
  const recap = dish.acts.recap;
  const recapHeight = recap.length ? 108 : 0;
  const ch = (legacy ? 353 : 329) + recapHeight;
  const box: Rect = { x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2), width: cw, height: ch };
  drawGlassPanel(ctx, box, ending.color, 'rgba(10,16,30,0.97)');

  ctx.textAlign = 'center';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = ending.color;
  ctx.fillText(ending.tag, box.x + cw / 2, box.y + 24);

  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(ending.title.replace('结局：', ''), box.x + cw / 2, box.y + 49);

  ctx.textAlign = 'left';
  ctx.font = '10.5px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  drawWrappedText(ctx, ending.desc, box.x + 18, box.y + 74, cw - 36, 16, 3);

  // Compact stats bar
  const statR: Rect = { x: box.x + 18, y: box.y + 132, width: cw - 36, height: 48 };
  drawGlassCard(ctx, statR, 'rgba(15,23,42,0.85)', 'rgba(100,116,139,0.4)');
  ctx.font = 'bold 10.5px ui-monospace, monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`第 ${st.year} 年   ✨+${st.lastRunLabPointsEarned} 创世遗珍`, statR.x + 12, statR.y + 20);
  ctx.font = '9.5px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `结局收藏 ${st.endingsSeen.length}/${ENDING_LIST.length}  ·  成就 ${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}`,
    statR.x + 12,
    statR.y + 38,
  );

  if (recap.length) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('三步因果复盘', box.x + 18, box.y + 201);
    for (const [i, entry] of recap.entries()) {
      ctx.fillStyle = '#abebd5';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillText(`第 ${entry.year} 年`, box.x + 18, box.y + 224 + i * 27);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#d7e1e6';
      drawWrappedText(ctx, entry.text, box.x + 62, box.y + 223 + i * 27, cw - 80, 11, 2);
    }
  }
  if (legacy) {
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillStyle = '#c4b5fd';
    ctx.fillText(`下局遗产 · ${legacy.name}`, box.x + 18, box.y + 203 + recapHeight, cw - 36);
  }

  const endlessY = box.y + (legacy ? 220 : 196) + recapHeight;
  zones.endingEndlessBtn = { x: box.x + 18, y: endlessY, width: cw - 36, height: 37 };
  drawGlassCard(ctx, zones.endingEndlessBtn, '#176454', '#84e6ba');
  ctx.fillStyle = '#e9fff2';
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('留在这个世界继续玩（无尽沙盒）', box.x + cw / 2, endlessY + 23);
  const btnY = endlessY + 43;
  zones.endingRestartBtn = { x: box.x + 18, y: btnY, width: cw - 36, height: 36 };
  drawGlassCard(ctx, zones.endingRestartBtn, 'rgba(14,116,144,0.65)', '#38bdf8');
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#f0f9ff';
  ctx.textAlign = 'center';
  ctx.fillText('🌍 开启下一纪元', box.x + cw / 2, btnY + 22);

  const halfW = Math.floor((cw - 44) / 2);
  zones.endingSwitchMapBtn = { x: box.x + 18, y: btnY + 44, width: halfW, height: 32 };
  zones.endingMetaBtn = { x: box.x + 26 + halfW, y: btnY + 44, width: halfW, height: 32 };

  drawGlassCard(ctx, zones.endingSwitchMapBtn, 'rgba(30,41,59,0.9)', '#4ade80');
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.fillStyle = '#86efac';
  ctx.fillText('🗺 指定地形', zones.endingSwitchMapBtn.x + halfW / 2, btnY + 64);

  drawGlassCard(ctx, zones.endingMetaBtn, 'rgba(56,28,80,0.85)', '#e879f9');
  ctx.fillStyle = '#f5d0fe';
  ctx.fillText('✨ 升级永久遗珍', zones.endingMetaBtn.x + halfW / 2, btnY + 64);
  ctx.textAlign = 'left';
}
