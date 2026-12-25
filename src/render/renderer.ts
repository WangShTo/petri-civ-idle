import {
  ACHIEVEMENTS,
  DROPPERS,
  DROPPER_BY_ID,
  ERAS,
  EVENT_BY_ID,
  LAB_UPGRADES,
  LAW_BY_ID,
  MAPS,
  MAP_BY_ID,
  SEASON_BY_ID,
} from '../core/config';
import { ENDING_LIST, ENDINGS } from '../core/dialogue';
import type { GameEngine } from '../core/engine';
import { WORLD_RADIUS } from '../core/terrain';
import type {
  AchievementBranch,
  DropperId,
  LabUpgradeId,
  LawId,
  MapId,
  SeasonType,
  SpeedMultiplier,
  WeatherType,
} from '../core/types';
import type { PlatformAdapter, Rect } from '../platform/adapter';
import {
  BUILDING_SPRITES,
  CITIZEN_SPRITES,
  DROPPER_SPRITES,
  EXTRA_SPRITES,
  drawSprite,
  spriteForAchievementIcon,
} from './sprites';

export type ModalTab = AchievementBranch | 'specimens';

export interface HudHitZones {
  trophyBtn: Rect;
  upgradeBtn: Rect;
  muteBtn: Rect;
  mapPillBtn: Rect;
  speedBtns: Array<{ mult: SpeedMultiplier; rect: Rect }>;
  pageBtn: Rect;
  dropperSlots: Array<{ id: DropperId; rect: Rect }>;
  lawCards: Array<{ id: LawId; rect: Rect }>;
  lawRerollBtn: Rect;
  eventChoices: Array<{ id: string; rect: Rect }>;
  achCloseBtn: Rect;
  achResetBtn: Rect;
  achTabs: Array<{ tab: ModalTab; rect: Rect }>;
  upgradeCloseBtn: Rect;
  upgradeCards: Array<{ id: LabUpgradeId; rect: Rect }>;
  mapCloseBtn: Rect;
  mapCards: Array<{ id: MapId; rect: Rect }>;
  mapRandomBtn: Rect;
  restartBtn: Rect;
  endingSwitchMapBtn: Rect;
}

function hitRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.floor(n)}`;
}

const WEATHER_LABELS: Record<WeatherType, { icon: string; name: string; color: string }> = {
  clear: { icon: '☀', name: '晴朗', color: '#fde047' },
  acid_rain: { icon: '🌧', name: '酸雨', color: '#a3e635' },
  smog_fog: { icon: '🌫', name: '浓雾', color: '#94a3b8' },
  aurora: { icon: '🌌', name: '极光', color: '#4ade80' },
  mag_storm: { icon: '⚡', name: '磁暴', color: '#c084fc' },
  blizzard: { icon: '❄', name: '暴雪', color: '#93c5fd' },
};

const EMPTY_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };

export class GameRenderer {
  private readonly engine: GameEngine;
  private readonly adapter: PlatformAdapter;
  private ctx: CanvasRenderingContext2D | null = null;
  private animTime = 0;
  private activeModalTab: ModalTab = 'evolve';

  zones: HudHitZones = {
    trophyBtn: { ...EMPTY_RECT },
    upgradeBtn: { ...EMPTY_RECT },
    muteBtn: { ...EMPTY_RECT },
    mapPillBtn: { ...EMPTY_RECT },
    speedBtns: [],
    pageBtn: { ...EMPTY_RECT },
    dropperSlots: [],
    lawCards: [],
    lawRerollBtn: { ...EMPTY_RECT },
    eventChoices: [],
    achCloseBtn: { ...EMPTY_RECT },
    achResetBtn: { ...EMPTY_RECT },
    achTabs: [],
    upgradeCloseBtn: { ...EMPTY_RECT },
    upgradeCards: [],
    mapCloseBtn: { ...EMPTY_RECT },
    mapCards: [],
    mapRandomBtn: { ...EMPTY_RECT },
    restartBtn: { ...EMPTY_RECT },
    endingSwitchMapBtn: { ...EMPTY_RECT },
  };

  constructor(engine: GameEngine, adapter: PlatformAdapter) {
    this.engine = engine;
    this.adapter = adapter;
    this.ctx = adapter.getCanvas().getContext('2d');
  }

  handleUiTap(x: number, y: number): boolean {
    const st = this.engine.state;

    if (st.phase === 'ending') {
      if (hitRect(this.zones.restartBtn, x, y)) {
        this.engine.resetGame(true);
      } else if (hitRect(this.zones.endingSwitchMapBtn, x, y)) {
        this.engine.state.phase = 'running';
        this.engine.toggleMapModal(true);
      }
      return true;
    }

    if (st.mapModalOpen) {
      if (hitRect(this.zones.mapCloseBtn, x, y)) {
        this.engine.toggleMapModal(false);
        return true;
      }
      if (hitRect(this.zones.mapRandomBtn, x, y)) {
        this.engine.selectRandomMap();
        return true;
      }
      for (const mc of this.zones.mapCards) {
        if (hitRect(mc.rect, x, y)) {
          if (mc.id === st.mapId) this.engine.toggleMapModal(false);
          else this.engine.selectMap(mc.id);
          return true;
        }
      }
      return true;
    }

    if (st.upgradeModalOpen) {
      if (hitRect(this.zones.upgradeCloseBtn, x, y)) {
        this.engine.toggleUpgradeModal(false);
        return true;
      }
      for (const uc of this.zones.upgradeCards) {
        if (hitRect(uc.rect, x, y)) {
          this.engine.buyLabUpgrade(uc.id);
          return true;
        }
      }
      return true;
    }

    if (st.achModalOpen) {
      if (hitRect(this.zones.achCloseBtn, x, y)) {
        this.engine.toggleAchModal(false);
        return true;
      }
      if (hitRect(this.zones.achResetBtn, x, y)) {
        this.engine.requestResetMeta();
        return true;
      }
      for (const tab of this.zones.achTabs) {
        if (hitRect(tab.rect, x, y)) {
          this.activeModalTab = tab.tab;
          if (tab.tab !== 'specimens') this.engine.setAchBranch(tab.tab);
          else this.engine.sfx.playTap();
          return true;
        }
      }
      return true;
    }

    if (st.activeEvent !== null) {
      for (const ch of this.zones.eventChoices) {
        if (hitRect(ch.rect, x, y)) {
          this.engine.resolveDishEvent(ch.id);
          return true;
        }
      }
      return true;
    }

    if (st.pendingLawChoices.length > 0) {
      if (hitRect(this.zones.lawRerollBtn, x, y)) {
        this.engine.rerollLaws();
        return true;
      }
      for (const card of this.zones.lawCards) {
        if (hitRect(card.rect, x, y)) {
          this.engine.pickLaw(card.id);
          return true;
        }
      }
      return true;
    }

    if (hitRect(this.zones.trophyBtn, x, y)) {
      this.engine.toggleAchModal(true);
      return true;
    }
    if (hitRect(this.zones.upgradeBtn, x, y)) {
      this.engine.toggleUpgradeModal(true);
      return true;
    }
    if (hitRect(this.zones.muteBtn, x, y)) {
      this.engine.toggleMute();
      return true;
    }
    if (hitRect(this.zones.mapPillBtn, x, y)) {
      this.engine.toggleMapModal(true);
      return true;
    }

    for (const sb of this.zones.speedBtns) {
      if (hitRect(sb.rect, x, y)) {
        this.engine.setSpeed(sb.mult);
        return true;
      }
    }

    if (hitRect(this.zones.pageBtn, x, y)) {
      this.engine.cycleDockPage(1);
      return true;
    }

    for (const slot of this.zones.dropperSlots) {
      if (hitRect(slot.rect, x, y)) {
        this.engine.selectDropper(slot.id);
        return true;
      }
    }

    return false;
  }

  render(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.animTime += dt;

    const { width, height } = this.adapter.getLogicalSize();
    if (width <= 0 || height <= 0) return;
    const dpr = this.adapter.getDpr();
    const safe = this.adapter.getSafeArea();
    const capsule = this.adapter.getCapsuleRect();

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topHudH = 56;
    const topHudY = Math.max(8, safe.top + 6);
    const envBarY = topHudY + topHudH + 2;
    const toastY = envBarY + 24;
    const bottomDockH = 128 + safe.bottom;
    const bottomDockY = height - bottomDockH;

    const playTop = toastY + 36;
    const playBottom = bottomDockY - 8;
    const availH = Math.max(176, playBottom - playTop);
    const dishR = Math.floor(Math.min(width * 0.455, availH * 0.49));
    const dishCX = Math.floor(width / 2);
    const dishCY = Math.floor(playTop + availH / 2);
    this.engine.updateDishTransform(dishCX, dishCY, dishR, width, height);

    const st = this.engine.state;
    const rebel = st.rebellion.active;

    this.drawWorkbenchBg(ctx, width, height, rebel);

    const shakeX = st.shakeTimer > 0 ? (Math.random() - 0.5) * st.shakeMag * (st.shakeTimer / 0.3) : 0;
    const shakeY = st.shakeTimer > 0 ? (Math.random() - 0.5) * st.shakeMag * (st.shakeTimer / 0.3) : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawPetriDish(ctx, dishCX, dishCY, dishR);
    ctx.restore();

    this.drawTopHud(ctx, width, topHudY, topHudH, capsule);
    this.drawEnvStrip(ctx, width, envBarY);
    this.drawBottomZone(ctx, width, height, bottomDockY, safe.bottom);

    if (rebel) {
      this.drawRebellionEntities(ctx, width, bottomDockY);
    }

    this.drawScreenSpacePopups(ctx);
    this.drawMcToasts(ctx, width, toastY);

    if (st.activeEvent !== null && st.phase !== 'ending') {
      this.drawEventModal(ctx, width, height);
    } else if (st.pendingLawChoices.length > 0 && st.phase !== 'ending') {
      this.drawLawModal(ctx, width, bottomDockY);
    }
    if (st.achModalOpen) {
      this.drawAchievementTreeModal(ctx, width, height, topHudY);
    }
    if (st.upgradeModalOpen) {
      this.drawUpgradeModal(ctx, width, height, topHudY);
    }
    if (st.mapModalOpen) {
      this.drawMapModal(ctx, width, height, topHudY);
    }
    if (st.phase === 'ending') {
      this.drawEndingModal(ctx, width, height);
    }

    ctx.restore();
  }

  private drawWorkbenchBg(ctx: CanvasRenderingContext2D, w: number, h: number, rebel: boolean): void {
    ctx.fillStyle = rebel ? '#140910' : '#0e131d';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = rebel ? 'rgba(244,63,94,0.12)' : 'rgba(148,163,184,0.075)';
    ctx.lineWidth = 1;
    const step = 24;
    ctx.beginPath();
    for (let x = 12; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 12; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  private drawEnvStrip(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const st = this.engine.state;
    const mapCfg = MAP_BY_ID[st.mapId];
    const seasonCfg = SEASON_BY_ID[st.season];
    const wInfo = WEATHER_LABELS[st.weather];
    const tempVal = Math.round(st.temperature);
    const tempCol = tempVal <= -8 ? '#93c5fd' : tempVal >= 50 ? '#fb7185' : '#cbd5e1';
    const radCol = st.radiation >= 50 ? '#c084fc' : '#94a3b8';
    const schCol = st.schism >= 60 ? '#fb923c' : '#94a3b8';
    const avgUnrest = Math.round((st.unrest.left + st.unrest.right) / 2);

    ctx.fillStyle = 'rgba(13,18,29,0.92)';
    ctx.fillRect(0, y, w, 22);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, y + 21, w, 1);

    // Clickable Map Selector Pill on left (crisp pixel map icon + short name)
    const mapRect: Rect = { x: 6, y: y + 2, width: 48, height: 18 };
    this.zones.mapPillBtn = mapRect;
    this.drawPixelBox(ctx, mapRect, '#182334', mapCfg.accentColor);
    drawSprite(ctx, 'env_map_ico', EXTRA_SPRITES.map_icon, mapRect.x + 11, mapRect.y + 9, 1.4, true);
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillStyle = mapCfg.accentColor;
    ctx.textAlign = 'left';
    ctx.fillText(mapCfg.shortName, mapRect.x + 21, mapRect.y + 12);

    // Random Season Badge
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = seasonCfg.color;
    ctx.fillText(`${seasonCfg.icon}${seasonCfg.shortName}`, 58, y + 15);

    // Telemetry values (with clean spacing after ☢!)
    ctx.fillStyle = tempCol;
    ctx.fillText(`🌡${tempVal}°`, 92, y + 15);
    ctx.fillStyle = radCol;
    ctx.fillText(`☢ ${Math.round(st.radiation)}%`, 136, y + 15);
    ctx.fillStyle = schCol;
    ctx.fillText(`⚔${Math.round(st.schism)}%`, 184, y + 15);
    ctx.fillStyle = avgUnrest >= 55 ? '#fb7185' : '#94a3b8';
    ctx.fillText(`躁${avgUnrest}%`, 228, y + 15);

    ctx.textAlign = 'right';
    ctx.fillStyle = wInfo.color;
    ctx.fillText(`${wInfo.icon}${wInfo.name}`, w - 8, y + 15);
    ctx.textAlign = 'left';
  }

  private drawPetriDish(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    const st = this.engine.state;
    const t = this.animTime;
    const rebel = st.rebellion.active;
    const frozen = this.engine.isSeaFrozen();
    const mapCfg = MAP_BY_ID[st.mapId];
    const scale = (r * 2) / (WORLD_RADIUS * 2);

    const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r + 20);
    halo.addColorStop(
      0,
      rebel
        ? 'rgba(244,63,94,0.36)'
        : frozen
          ? 'rgba(147,197,253,0.32)'
          : st.mapId === 'volcanic_rift'
            ? 'rgba(249,115,22,0.25)'
            : st.mapId === 'fungal_swamp'
              ? 'rgba(192,132,252,0.24)'
              : 'rgba(56,189,248,0.2)',
    );
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 5, r + 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.imageSmoothingEnabled = false;
    const totalSmog = st.smogLevel.left + st.smogLevel.right;
    const baseTerrain = rebel
      ? this.engine.terrain.canvasRebel
      : frozen
        ? this.engine.terrain.canvasIce
        : this.engine.terrain.canvasNormal;
    ctx.drawImage(baseTerrain, cx - r, cy - r, r * 2, r * 2);

    if (!rebel && !frozen && totalSmog > 0.1) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, totalSmog * 0.55);
      ctx.drawImage(this.engine.terrain.canvasSmog, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    }

    // Shore shimmer (magma embers on volcanic_rift, teal foam on ring_atoll, glow on fungal_swamp)
    if (!frozen) {
      const shimmerCol = rebel
        ? 'rgba(251,113,133,0.65)'
        : st.mapId === 'volcanic_rift'
          ? 'rgba(253,224,71,0.75)'
          : st.mapId === 'fungal_swamp'
            ? 'rgba(134,239,172,0.65)'
            : 'rgba(224,247,250,0.55)';
      for (let i = 0; i < this.engine.terrain.shorePoints.length; i += 4) {
        const sp = this.engine.terrain.shorePoints[i];
        if (Math.sin(t * 2.8 + sp.x * 0.4 + sp.y * 0.3) > 0.35) {
          const pt = this.engine.worldToScreen(sp.x, sp.y);
          ctx.fillStyle = shimmerCol;
          ctx.fillRect(Math.round(pt.sx), Math.round(pt.sy), 2, 2);
        }
      }
    }

    // Dynamic Cross-Water Bridge aligned to current map's docks
    if (st.bridgeBuilt) {
      const dL = this.engine.terrain.leftDock;
      const dR = this.engine.terrain.rightDock;
      const p1 = this.engine.worldToScreen(dL.x - 2, (dL.y + dR.y) * 0.5 - 2);
      const p2 = this.engine.worldToScreen(dR.x + 2, (dL.y + dR.y) * 0.5 + 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(p1.sx, p1.sy, p2.sx - p1.sx, Math.max(6, p2.sy - p1.sy));
      ctx.fillStyle = '#d97706';
      for (let bx = p1.sx + 3; bx < p2.sx - 4; bx += 8) {
        ctx.fillRect(bx, p1.sy + 1, 5, Math.max(4, p2.sy - p1.sy - 2));
      }
    }

    // Map-specific natural decorations (pine / palm / vent / ice_crystal / shroom)
    const sprScale = Math.max(1.5, Math.min(2.35, scale * 0.85));
    for (const tr of this.engine.terrain.trees) {
      const pt = this.engine.worldToScreen(tr.x, tr.y);
      const sprite = EXTRA_SPRITES[tr.kind] ?? EXTRA_SPRITES.pine;
      drawSprite(ctx, `dec_${tr.kind}`, sprite, pt.sx, pt.sy, sprScale * 0.85, true);
    }

    for (const boat of st.boats) {
      const pt = this.engine.worldToScreen(boat.x, boat.y);
      drawSprite(ctx, 'boat', EXTRA_SPRITES.boat, pt.sx, pt.sy + Math.sin(t * 4) * 1.5, sprScale * 0.9, true);
    }

    for (const b of st.buildings) {
      const pt = this.engine.worldToScreen(b.x, b.y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pt.sx - 9, pt.sy + 5, 18, 4);
      drawSprite(ctx, `bld_${b.type}`, BUILDING_SPRITES[b.type], pt.sx, pt.sy, sprScale, true);

      if (b.type === 'totem' || b.type === 'bonfire' || b.type === 'furnace' || b.type === 'cyber_spire' || b.type === 'spore_hive') {
        const gr = ctx.createRadialGradient(pt.sx, pt.sy, 2, pt.sx, pt.sy, 22);
        const col =
          b.type === 'furnace' || b.type === 'cyber_spire'
            ? 'rgba(56,189,248,0.32)'
            : b.type === 'spore_hive'
              ? 'rgba(192,132,252,0.35)'
              : 'rgba(253,224,71,0.3)';
        gr.addColorStop(0, col);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interactive Anomaly Crates / Pods (tap to open!)
    for (const a of st.anomalies) {
      const pt = this.engine.worldToScreen(a.x, a.y);
      const bob = Math.sin(a.bobPhase) * 2.5;
      const haloR = 13 + Math.sin(t * 6) * 2.5;
      const g = ctx.createRadialGradient(pt.sx, pt.sy + bob, 2, pt.sx, pt.sy + bob, haloR);
      g.addColorStop(0, 'rgba(253,224,71,0.55)');
      g.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy + bob, haloR, 0, Math.PI * 2);
      ctx.fill();
      const spr =
        a.kind === 'bottle'
          ? EXTRA_SPRITES.bottle
          : a.kind === 'core'
            ? EXTRA_SPRITES.core
            : a.kind === 'crystal'
              ? EXTRA_SPRITES.ice_crystal
              : a.kind === 'spore_pod'
                ? EXTRA_SPRITES.spore_pod
                : EXTRA_SPRITES.crate;
      drawSprite(ctx, `anm_${a.kind}`, spr, pt.sx, pt.sy + bob, sprScale * 1.05, true);
    }

    // 8 distinct mutated citizen classes
    for (const c of st.citizens) {
      const pt = this.engine.worldToScreen(c.x, c.y);
      const bob =
        c.mutation === 'ghost'
          ? Math.sin(t * 4 + c.stepPhase) * 3
          : c.state === 'walk'
            ? (Math.floor(c.stepPhase) % 2) * -2
            : 0;
      const lift = c.heldByGod ? -10 : 0;

      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pt.sx - 4, pt.sy + 6, 8, 2);

      ctx.save();
      if (c.mutation === 'ghost') ctx.globalAlpha = 0.84;
      drawSprite(ctx, `cit_${c.mutation}`, CITIZEN_SPRITES[c.mutation], pt.sx, pt.sy + bob + lift, sprScale * 0.92, true);
      ctx.restore();
    }

    // Orbs
    for (const o of st.orbs) {
      const pt = this.engine.worldToScreen(o.x, o.y);
      const pulse = 1 + Math.sin(t * 7 + o.x) * 0.18;
      const g = ctx.createRadialGradient(pt.sx, pt.sy, 1, pt.sx, pt.sy, 11 * pulse);
      g.addColorStop(0, o.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, 11 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(pt.sx - 2), Math.round(pt.sy - 2), 4, 4);
    }

    // Season & Weather overlays inside dish
    this.drawSeasonOverlay(ctx, cx, cy, r, st.season, t);
    this.drawWeatherOverlay(ctx, cx, cy, r, st.weather, t);

    // Particles
    for (const p of st.particles) {
      const pt = this.engine.worldToScreen(p.x, p.y);
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        const rad = (1 - alpha) * 44 + 6;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        const sz = Math.max(2, Math.round(p.size * 1.6));
        ctx.fillRect(Math.round(pt.sx), Math.round(pt.sy), sz, sz);
      }
      ctx.restore();
    }

    // Spotlight & Crosshair
    if (this.engine.pointer.down && this.engine.pointer.insideDish) {
      const aim = this.engine.worldToScreen(this.engine.pointer.aimWorldX, this.engine.pointer.aimWorldY);
      if (!st.selectedDropper && !this.engine.pointer.dragCitizenId) {
        const spotR = 40 * (1 + st.labUpgrades.lens * 0.18);
        const sg = ctx.createRadialGradient(aim.sx, aim.sy, 4, aim.sx, aim.sy, spotR);
        sg.addColorStop(0, 'rgba(254,240,138,0.42)');
        sg.addColorStop(1, 'rgba(254,240,138,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(aim.sx, aim.sy, spotR, 0, Math.PI * 2);
        ctx.fill();
      }
      const dist = Math.hypot(aim.sx - this.engine.pointer.screenX, aim.sy - this.engine.pointer.screenY);
      if (dist > 10) {
        ctx.strokeStyle = 'rgba(56,189,248,0.75)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(this.engine.pointer.screenX, this.engine.pointer.screenY - 12);
        ctx.lineTo(aim.sx, aim.sy + 12);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = st.selectedDropper ? DROPPER_BY_ID[st.selectedDropper].color : '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(aim.sx, aim.sy, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(aim.sx - 1), Math.round(aim.sy - 1), 2, 2);
    }

    // Floating texts & speech bubbles
    ctx.textAlign = 'center';
    for (const f of st.floatingTexts) {
      if (f.inScreenSpace) continue;
      const pt = this.engine.worldToScreen(f.x, f.y);
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / 0.4);
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillText(f.text, pt.sx + 1, pt.sy + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, pt.sx, pt.sy);
      ctx.restore();
    }
    for (const sb of st.speechBubbles) {
      if (sb.inScreenSpace) continue;
      const pt = this.engine.worldToScreen(sb.x, sb.y);
      this.drawBubble(ctx, pt.sx, pt.sy, sb.text, Boolean(sb.danger), cx - r + 6, cx + r - 6);
    }
    ctx.textAlign = 'left';

    if (st.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = st.flashAlpha;
      ctx.fillStyle = st.flashColor;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    }

    const vig = ctx.createRadialGradient(cx, cy, r * 0.65, cx, cy, r);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, rebel ? 'rgba(60,6,22,0.48)' : 'rgba(4,10,22,0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.strokeStyle = 'rgba(255,255,255,0.26)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, Math.PI * 1.14, Math.PI * 1.44);
    ctx.stroke();

    ctx.restore();

    ctx.strokeStyle = rebel ? '#fb7185' : frozen ? '#93c5fd' : mapCfg.accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    if (st.glassCracks > 0) {
      ctx.strokeStyle = Math.floor(t * 7) % 2 === 0 ? '#ffe4e6' : '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.65, cy + r * 0.72);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.52);
      ctx.lineTo(cx + r * 0.58, cy + r * 0.34);
      ctx.moveTo(cx - r * 0.62, cy - r * 0.74);
      ctx.lineTo(cx - r * 0.42, cy - r * 0.52);
      ctx.stroke();
    }
  }

  private drawSeasonOverlay(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    season: SeasonType,
    t: number,
  ): void {
    ctx.save();
    if (season === 'spring') {
      ctx.fillStyle = 'rgba(134,239,172,0.55)';
      for (let i = 0; i < 10; i++) {
        const px = cx - r + ((i * 59 + t * 18) % (r * 2));
        const py = cy - r + ((i * 43 + t * 22) % (r * 2));
        ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
      }
    } else if (season === 'summer') {
      ctx.fillStyle = 'rgba(251,191,36,0.06)';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    } else if (season === 'autumn') {
      ctx.fillStyle = 'rgba(251,146,60,0.7)';
      for (let i = 0; i < 12; i++) {
        const px = cx - r + ((i * 47 + t * 26) % (r * 2));
        const py = cy - r + ((i * 37 + t * 34) % (r * 2));
        ctx.fillRect(Math.round(px), Math.round(py), 3, 2);
      }
    } else if (season === 'winter') {
      ctx.fillStyle = 'rgba(224,242,254,0.62)';
      for (let i = 0; i < 14; i++) {
        const px = cx - r + ((i * 53 + t * 14) % (r * 2));
        const py = cy - r + ((i * 31 + t * 36) % (r * 2));
        ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
      }
    } else if (season === 'anomaly') {
      ctx.fillStyle = 'rgba(232,121,249,0.08)';
      const bandY = cy - r + ((t * 48) % (r * 2));
      ctx.fillRect(cx - r, bandY, r * 2, 6);
    }
    ctx.restore();
  }

  private drawWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    weather: WeatherType,
    t: number,
  ): void {
    if (weather === 'clear') return;
    ctx.save();
    if (weather === 'acid_rain') {
      ctx.strokeStyle = 'rgba(163,230,53,0.48)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 18; i++) {
        const rx = cx - r + ((i * 37 + t * 45) % (r * 2));
        const ry = cy - r + ((i * 53 + t * 140) % (r * 2));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 3, ry + 8);
        ctx.stroke();
      }
    } else if (weather === 'blizzard') {
      ctx.fillStyle = 'rgba(241,245,249,0.75)';
      for (let i = 0; i < 24; i++) {
        const sx = cx - r + ((i * 41 + t * 38) % (r * 2));
        const sy = cy - r + ((i * 29 + t * 72) % (r * 2));
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    } else if (weather === 'aurora') {
      const ag = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy);
      ag.addColorStop(0, 'rgba(74,222,128,0.16)');
      ag.addColorStop(0.5, 'rgba(56,189,248,0.18)');
      ag.addColorStop(1, 'rgba(192,132,252,0.16)');
      ctx.fillStyle = ag;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 1.2);
    } else if (weather === 'smog_fog') {
      ctx.fillStyle = 'rgba(100,116,139,0.22)';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    } else if (weather === 'mag_storm') {
      if (Math.sin(t * 14) > 0.78) {
        ctx.fillStyle = 'rgba(192,132,252,0.14)';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }

  private drawTopHud(ctx: CanvasRenderingContext2D, w: number, y: number, h: number, capsule: Rect): void {
    const st = this.engine.state;
    const eraCfg = ERAS[st.era];

    const trophyRect: Rect = { x: 8, y: y + 4, width: 42, height: 38 };
    const upgradeRect: Rect = { x: 53, y: y + 4, width: 32, height: 38 };
    const muteRect: Rect = { x: 88, y: y + 4, width: 24, height: 38 };
    this.zones.trophyBtn = trophyRect;
    this.zones.upgradeBtn = upgradeRect;
    this.zones.muteBtn = muteRect;

    this.drawPixelBox(ctx, trophyRect, '#1b2232', '#475569');
    drawSprite(ctx, 'trophy', EXTRA_SPRITES.trophy, trophyRect.x + 21, trophyRect.y + 14, 2, true);
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(`${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}`, trophyRect.x + 21, trophyRect.y + 34);

    // Lab Upgrades button (pulses gold when an upgrade is affordable!)
    const canBuyLab = this.engine.hasAffordableLabUpgrade();
    this.drawPixelBox(
      ctx,
      upgradeRect,
      canBuyLab ? '#1c2b24' : '#1b2232',
      canBuyLab ? (Math.floor(this.animTime * 3) % 2 === 0 ? '#fde047' : '#4ade80') : '#475569',
    );
    drawSprite(ctx, 'flask_btn', EXTRA_SPRITES.flask, upgradeRect.x + 16, upgradeRect.y + 14, 2, true);
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillStyle = canBuyLab ? '#fef08a' : '#94a3b8';
    ctx.fillText('升级', upgradeRect.x + 16, upgradeRect.y + 34);

    this.drawPixelBox(ctx, muteRect, '#1b2232', '#475569');
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = st.muted ? '#64748b' : '#e2e8f0';
    ctx.fillText(st.muted ? '🔇' : '🔊', muteRect.x + 12, muteRect.y + 24);
    ctx.textAlign = 'left';

    const resX = 118;
    const maxW = Math.max(110, capsule.x - resX - 6);

    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillStyle = st.faith <= 6 ? '#fb7185' : '#fde047';
    ctx.fillText(`★${fmtNum(st.faith)}`, resX, y + 17);

    ctx.fillStyle = '#38bdf8';
    const entTxt = st.rebellion.active
      ? `压制 ${Math.round(st.rebellion.progress * 100)}%`
      : `◈${fmtNum(st.entropy)}/${eraCfg.entropyGoal}`;
    ctx.fillText(entTxt, resX + 58, y + 17, Math.max(50, maxW - 58));

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = st.rebellion.active ? '#fda4af' : '#cbd5e1';
    const subTxt = st.rebellion.active
      ? `皿体 ${Math.round(st.dishIntegrity)}% · ${eraCfg.name}`
      : `第${st.year}年 · ${eraCfg.name}`;
    ctx.fillText(subTxt, resX, y + 32, maxW);

    const barW = Math.min(maxW, 150);
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(resX, y + 37, barW, 7);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(resX + 0.5, y + 37.5, barW - 1, 6);

    const ratio = st.rebellion.active
      ? Math.max(0, st.dishIntegrity / 100)
      : Math.max(0, Math.min(1, st.filterRemainingSec / eraCfg.filterDurationSec));
    ctx.fillStyle = st.rebellion.active ? '#f43f5e' : ratio < 0.25 ? '#f59e0b' : '#22c55e';
    ctx.fillRect(resX + 1, y + 38, Math.round((barW - 2) * ratio), 5);

    if (this.adapter.getPlatformName() === 'web') {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(capsule.x, capsule.y, capsule.width, capsule.height, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('··· | ◉', capsule.x + capsule.width / 2, capsule.y + 20);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    ctx.fillStyle = '#242f44';
    ctx.fillRect(0, y + h - 2, w, 1);
  }

  private drawBottomZone(ctx: CanvasRenderingContext2D, w: number, h: number, y: number, safeBottom: number): void {
    const st = this.engine.state;

    ctx.fillStyle = '#111622';
    ctx.fillRect(0, y, w, h - y);
    ctx.fillStyle = '#2c374e';
    ctx.fillRect(0, y, w, 2);

    const row1Y = y + 8;
    // 5 Time Controls: [⏸][.5][1x][2x][3x]
    const speedW = 25;
    const speedGap = 3;
    const speedTotalW = speedW * 5 + speedGap * 4;
    const speedStartX = w - 8 - speedTotalW;

    const pillW = Math.max(110, speedStartX - 16);
    ctx.fillStyle = '#192234';
    ctx.fillRect(8, row1Y, pillW, 24);
    ctx.strokeStyle = st.selectedDropper ? DROPPER_BY_ID[st.selectedDropper].color : '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8.5, row1Y + 0.5, pillW - 1, 23);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = st.selectedDropper ? '#fef08a' : '#7dd3fc';
    const modeStr = st.selectedDropper
      ? `投放：${DROPPER_BY_ID[st.selectedDropper].name}（再点取消）`
      : '✋ 空手：聚光/吸球/抓人/拆箱';
    ctx.fillText(modeStr, 14, row1Y + 16, pillW - 10);

    this.zones.speedBtns = [];
    const labels: Array<{ mult: SpeedMultiplier; label: string }> = [
      { mult: 0, label: '⏸' },
      { mult: 0.5, label: '.5' },
      { mult: 1, label: '1x' },
      { mult: 2, label: '2x' },
      { mult: 3, label: '3x' },
    ];
    labels.forEach((item, idx) => {
      const r: Rect = { x: speedStartX + idx * (speedW + speedGap), y: row1Y, width: speedW, height: 24 };
      this.zones.speedBtns.push({ mult: item.mult, rect: r });
      const active = st.speedMultiplier === item.mult;
      const locked = (item.mult === 2 || item.mult === 3) && st.speed2xLocked;
      this.drawPixelBox(
        ctx,
        r,
        active ? '#163250' : '#1b2232',
        locked ? '#f43f5e' : active ? '#38bdf8' : '#475569',
      );
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = locked ? '#fda4af' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, r.x + r.width / 2, r.y + 16);
      if (locked) {
        drawSprite(ctx, 'padlock', EXTRA_SPRITES.padlock, r.x + r.width - 3, r.y + 4, 1.5, true);
      }
    });
    ctx.textAlign = 'left';

    const row2Y = y + 38;
    const pageW = 68;
    const pageRect: Rect = { x: w - 8 - pageW, y: row2Y - 2, width: pageW, height: 18 };
    this.zones.pageBtn = pageRect;

    const otherUnlocked = DROPPERS.some(
      (d, idx) => Math.floor(idx / 5) !== st.dockPage && st.unlockedDroppers.includes(d.id),
    );
    this.drawPixelBox(
      ctx,
      pageRect,
      st.dockPage === 2 ? '#291a3d' : st.dockPage === 1 ? '#1a283d' : '#192234',
      otherUnlocked ? '#facc15' : '#475569',
    );
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = otherUnlocked ? '#fde047' : '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.fillText(`滴管 ${st.dockPage + 1}/3 ▸`, pageRect.x + pageW / 2, pageRect.y + 12);
    ctx.textAlign = 'left';

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = st.rebellion.active ? '#fda4af' : '#94a3b8';
    ctx.fillText(st.chronicle, 8, row2Y + 11, w - pageW - 22);

    // 5 Big Thumb-Friendly Dropper Slots across 3 Pages (dynamic escalating ★ cost!)
    const slotY = y + 58;
    const slotH = 62;
    const padX = 8;
    const gap = 6;
    const slotW = Math.floor((w - padX * 2 - gap * 4) / 5);
    const startIdx = st.dockPage * 5;
    const slice = DROPPERS.slice(startIdx, startIdx + 5);

    this.zones.dropperSlots = [];
    slice.forEach((cfg, idx) => {
      const r: Rect = { x: padX + idx * (slotW + gap), y: slotY, width: slotW, height: slotH };
      this.zones.dropperSlots.push({ id: cfg.id, rect: r });

      const unlocked = st.unlockedDroppers.includes(cfg.id);
      const selected = st.selectedDropper === cfg.id;
      const cd = st.dropperCooldowns[cfg.id];
      const tilted = st.tiltedDropperId === cfg.id;
      const liveCost = this.engine.getDropperCost(cfg.id);
      const affordable = st.faith >= liveCost;

      ctx.save();
      if (tilted) {
        ctx.translate(r.x + r.width / 2, r.y + r.height / 2);
        ctx.rotate(-0.14);
        ctx.translate(-(r.x + r.width / 2), -(r.y + r.height / 2));
      }

      const bg = !unlocked ? '#121621' : selected ? '#16314f' : cfg.id === 'eraser' ? '#32142b' : '#1b2232';
      const border = tilted ? '#fb7185' : selected ? '#38bdf8' : cfg.id === 'eraser' && unlocked ? '#ec4899' : '#3d4860';
      this.drawPixelBox(ctx, r, bg, border);

      ctx.textAlign = 'center';
      if (!unlocked) {
        ctx.font = 'bold 16px ui-monospace, monospace';
        ctx.fillStyle = '#475569';
        ctx.fillText('?', r.x + r.width / 2, r.y + 29);
        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText('成就解锁', r.x + r.width / 2, r.y + 49);
      } else {
        drawSprite(ctx, `drp_${cfg.id}`, DROPPER_SPRITES[cfg.id], r.x + r.width / 2, r.y + 19, 2.2, true);
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(cfg.shortName, r.x + r.width / 2, r.y + 41);
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.fillStyle = affordable ? '#fde047' : '#f87171';
        ctx.fillText(`${liveCost}★`, r.x + r.width / 2, r.y + 53);
      }

      if (unlocked && cd > 0) {
        const frac = Math.min(1, cd / cfg.cooldownSec);
        ctx.fillStyle = 'rgba(8,12,20,0.68)';
        ctx.fillRect(r.x + 2, r.y + 2 + (r.height - 4) * (1 - frac), r.width - 4, (r.height - 4) * frac);
      }
      ctx.restore();
    });
    ctx.textAlign = 'left';

    if (safeBottom > 8) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(w / 2 - 48, h - 7, 96, 3);
    }
  }

  private drawRebellionEntities(ctx: CanvasRenderingContext2D, w: number, bottomDockY: number): void {
    const st = this.engine.state;

    for (const m of st.missiles) {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(Math.round(m.x - 3), Math.round(m.y - 3), 6, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(m.x - 1), Math.round(m.y - 1), 2, 2);
    }

    for (const u of st.ufos) {
      if (u.state === 'down') continue;
      drawSprite(ctx, 'ufo', EXTRA_SPRITES.ufo, u.screenX, u.screenY, 2.5, true);
      const hpW = 28;
      const frac = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = '#090c12';
      ctx.fillRect(u.screenX - hpW / 2, u.screenY - 18, hpW, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(u.screenX - hpW / 2, u.screenY - 18, Math.round(hpW * frac), 4);
    }

    if (st.speed2xLocked) {
      ctx.fillStyle = 'rgba(244,63,94,0.88)';
      ctx.fillRect(w / 2 - 115, bottomDockY - 24, 230, 18);
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ 叛军飞碟锁死加速！用橡皮擦或狂点飞碟', w / 2, bottomDockY - 11);
      ctx.textAlign = 'left';
    }
  }

  private drawScreenSpacePopups(ctx: CanvasRenderingContext2D): void {
    const st = this.engine.state;
    ctx.textAlign = 'center';
    for (const f of st.floatingTexts) {
      if (!f.inScreenSpace) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / 0.4);
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
    for (const sb of st.speechBubbles) {
      if (!sb.inScreenSpace) continue;
      this.drawBubble(ctx, sb.x, sb.y, sb.text, Boolean(sb.danger));
    }
    ctx.textAlign = 'left';
  }

  private drawMcToasts(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const toasts = this.engine.state.toasts;
    if (toasts.length === 0) return;

    const toast = toasts[toasts.length - 1];
    const isAch = Boolean(toast.iconKey);
    const tw = Math.min(w - 22, 316);
    const th = isAch ? 54 : 34;
    const tx = Math.floor((w - tw) / 2);

    const border = isAch
      ? toast.isChallenge
        ? '#c084fc'
        : '#facc15'
      : toast.tone === 'warn'
        ? '#f59e0b'
        : '#38bdf8';

    this.drawPixelBox(ctx, { x: tx, y, width: tw, height: th }, '#202228', border);

    if (isAch) {
      this.drawPixelBox(ctx, { x: tx + 7, y: y + 9, width: 34, height: 34 }, '#14161b', border);
      drawSprite(ctx, `ach_${toast.iconKey}`, spriteForAchievementIcon(toast.iconKey), tx + 24, y + 26, 2.3, true);

      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = toast.isChallenge ? '#e879f9' : '#ffff55';
      ctx.fillText(toast.isChallenge ? '★ 挑战达成!' : '进度达成!', tx + 48, y + 17);

      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(toast.text, tx + 48, y + 33, tw - 56);

      if (toast.subtitle) {
        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(toast.subtitle, tx + 48, y + 46, tw - 56);
      }
    } else {
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(toast.text, w / 2, y + 21, tw - 16);
      ctx.textAlign = 'left';
    }
  }

  private drawEventModal(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const st = this.engine.state;
    const evId = st.activeEvent;
    if (!evId) return;
    const ev = EVENT_BY_ID[evId];
    const choices = this.engine.getVisibleEventChoices(evId);
    const twist = ev.mapTwists?.[st.mapId];
    const mapCfg = MAP_BY_ID[st.mapId];

    ctx.fillStyle = 'rgba(6,10,18,0.76)';
    ctx.fillRect(0, 0, w, h);

    const mw = Math.min(w - 20, 356);
    const choiceH = 44;
    const twistH = twist ? 36 : 0;
    const mh = 112 + twistH + choices.length * (choiceH + 7);
    const mx = Math.floor((w - mw) / 2);
    const my = Math.floor((h - mh) / 2);

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#141a28', '#f59e0b');

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`🧪 ${mapCfg.name} · 突发观察事件`, w / 2, my + 20);

    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ev.title, w / 2, my + 41);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    this.drawWrappedText(ctx, ev.desc, w / 2, my + 60, mw - 26, 15, 3);

    let cursorY = my + 102;
    if (twist) {
      const tr: Rect = { x: mx + 12, y: cursorY - 4, width: mw - 24, height: 34 };
      this.drawPixelBox(ctx, tr, '#152434', mapCfg.accentColor);
      ctx.textAlign = 'left';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = mapCfg.accentColor;
      const singleLine = ctx.measureText(`[${mapCfg.shortName}特性] ${twist}`).width <= tr.width - 16;
      this.drawWrappedTextLeft(
        ctx,
        `[${mapCfg.shortName}特性] ${twist}`,
        tr.x + 8,
        singleLine ? tr.y + 20 : tr.y + 14,
        tr.width - 16,
        12,
        2,
      );
      cursorY += twistH + 2;
    }

    this.zones.eventChoices = [];
    choices.forEach((ch, idx) => {
      const r: Rect = { x: mx + 12, y: cursorY + idx * (choiceH + 7), width: mw - 24, height: choiceH };
      this.zones.eventChoices.push({ id: ch.id, rect: r });

      const cost = ch.costFaith ?? 0;
      const canAfford = st.faith >= cost;
      const isMapSpecial = Boolean(ch.mapOnly);
      const borderCol = !canAfford ? '#7f1d1d' : isMapSpecial ? '#2dd4bf' : cost > 0 ? '#facc15' : '#475569';
      const fillCol = !canAfford ? '#17131a' : isMapSpecial ? '#132a2e' : '#1b2436';

      this.drawPixelBox(ctx, r, fillCol, borderCol);
      ctx.textAlign = 'left';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = !canAfford ? '#94a3b8' : isMapSpecial ? '#5eead4' : '#fef08a';
      const labelMaxW = cost > 0 ? r.width - 76 : r.width - 20;
      ctx.fillText(ch.label, r.x + 10, r.y + 17, labelMaxW);

      if (cost > 0) {
        ctx.textAlign = 'right';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillStyle = canAfford ? '#fde047' : '#f87171';
        ctx.fillText(canAfford ? `-${cost}★` : `缺★(${cost})`, r.x + r.width - 10, r.y + 17);
        ctx.textAlign = 'left';
      }

      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = canAfford ? '#94a3b8' : '#64748b';
      ctx.fillText(ch.hint, r.x + 10, r.y + 34, r.width - 20);
    });
    ctx.textAlign = 'left';
  }

  private drawLawModal(ctx: CanvasRenderingContext2D, w: number, bottomDockY: number): void {
    const st = this.engine.state;
    const choices = st.pendingLawChoices;
    const mw = Math.min(w - 14, 376);
    const mh = 208;
    const mx = Math.floor((w - mw) / 2);
    const my = bottomDockY - mh - 10;

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, 'rgba(11,16,28,0.96)', '#38bdf8');
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('⚡ 文明跃迁 · 选 1 条法则滴入培养皿', w / 2, my + 22);

    const gap = 7;
    const cw = Math.floor((mw - 20 - gap * 2) / 3);
    const ch = 132;
    const cy = my + 32;

    this.zones.lawCards = [];
    choices.forEach((lawId, idx) => {
      const cfg = LAW_BY_ID[lawId];
      const r: Rect = { x: mx + 10 + idx * (cw + gap), y: cy, width: cw, height: ch };
      this.zones.lawCards.push({ id: lawId, rect: r });

      this.drawPixelBox(ctx, r, '#182133', cfg.color);
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = cfg.color;
      ctx.fillText(cfg.name, r.x + cw / 2, r.y + 20, cw - 8);

      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      this.drawWrappedText(ctx, cfg.desc, r.x + cw / 2, r.y + 37, cw - 12, 14, 6);
    });

    // ★ Sink: Reroll Laws button!
    const rerollCost = this.engine.getLawRerollCost();
    const canReroll = st.faith >= rerollCost;
    const rrW = 164;
    const rrRect: Rect = { x: Math.floor(w / 2 - rrW / 2), y: cy + ch + 8, width: rrW, height: 26 };
    this.zones.lawRerollBtn = rrRect;
    this.drawPixelBox(ctx, rrRect, canReroll ? '#1b293d' : '#141720', canReroll ? '#fde047' : '#475569');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = canReroll ? '#fde047' : '#64748b';
    ctx.fillText(`🎲 换一批法则 (-${rerollCost}★)`, w / 2, rrRect.y + 17);
    ctx.textAlign = 'left';
  }

  private drawUpgradeModal(ctx: CanvasRenderingContext2D, w: number, h: number, topY: number): void {
    const st = this.engine.state;
    ctx.fillStyle = 'rgba(5,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mx = 10;
    const my = topY + 18;
    const mw = w - 20;
    const mh = Math.min(h - my - 28, 496);

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#151b26', '#4ade80');

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`🔬 实验室升级台 · 当前 ★${fmtNum(st.faith)}`, mx + 12, my + 25, mw - 58);

    const closeRect: Rect = { x: mx + mw - 36, y: my + 8, width: 26, height: 24 };
    this.zones.upgradeCloseBtn = closeRect;
    this.drawPixelBox(ctx, closeRect, '#2d1a24', '#fb7185');
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#ffe4e6';
    ctx.textAlign = 'center';
    ctx.fillText('×', closeRect.x + 13, closeRect.y + 17);
    ctx.textAlign = 'left';

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('把稀缺的星数投入硬件升级，或直接兑换催熟产熵冲破过滤器。', mx + 12, my + 45, mw - 24);

    const gridTop = my + 56;
    const gridH = mh - 70;
    const colGap = 8;
    const rowGap = 8;
    const colW = Math.floor((mw - 20 - colGap) / 2);
    const rowH = Math.floor((gridH - rowGap * 2) / 3);

    this.zones.upgradeCards = [];
    LAB_UPGRADES.forEach((u, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const r: Rect = {
        x: mx + 10 + col * (colW + colGap),
        y: gridTop + row * (rowH + rowGap),
        width: colW,
        height: rowH,
      };
      this.zones.upgradeCards.push({ id: u.id, rect: r });

      const lv = st.labUpgrades[u.id] || 0;
      const maxed = lv >= u.maxLevel;
      const cost = this.engine.getLabUpgradeCost(u.id);
      const canBuy = !maxed && st.faith >= cost;

      this.drawPixelBox(
        ctx,
        r,
        canBuy ? '#1b2836' : '#131722',
        maxed ? '#334155' : canBuy ? u.color : '#334155',
      );

      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = u.color;
      ctx.fillText(u.name, r.x + 8, r.y + 18, colW - 52);

      ctx.textAlign = 'right';
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(u.isConsumable ? `已用${lv}次` : `Lv.${lv}/${u.maxLevel}`, r.x + colW - 8, r.y + 18);
      ctx.textAlign = 'left';

      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      this.drawWrappedTextLeft(ctx, u.desc, r.x + 8, r.y + 34, colW - 14, 13, 4);

      const btnR: Rect = { x: r.x + 8, y: r.y + rowH - 28, width: colW - 16, height: 22 };
      this.drawPixelBox(ctx, btnR, maxed ? '#1e293b' : canBuy ? '#16354d' : '#1b1d26', maxed ? '#475569' : canBuy ? '#fde047' : '#475569');
      ctx.textAlign = 'center';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = maxed ? '#64748b' : canBuy ? '#fde047' : '#f87171';
      ctx.fillText(maxed ? '已满级' : `${u.isConsumable ? '立即注入' : '升级'} · ${cost}★`, btnR.x + btnR.width / 2, btnR.y + 15);
      ctx.textAlign = 'left';
    });
  }

  private drawMapModal(ctx: CanvasRenderingContext2D, w: number, h: number, topY: number): void {
    const st = this.engine.state;
    ctx.fillStyle = 'rgba(5,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mx = 10;
    const my = topY + 14;
    const mw = w - 20;
    const mh = Math.min(h - my - 22, 540);

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#151b26', '#38bdf8');

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`🗺 切换培养皿地图 (${st.mapsPlayed.length}/${MAPS.length} 已探索)`, mx + 12, my + 25, mw - 58);

    const closeRect: Rect = { x: mx + mw - 36, y: my + 8, width: 26, height: 24 };
    this.zones.mapCloseBtn = closeRect;
    this.drawPixelBox(ctx, closeRect, '#2d1a24', '#fb7185');
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#ffe4e6';
    ctx.textAlign = 'center';
    ctx.fillText('×', closeRect.x + 13, closeRect.y + 17);
    ctx.textAlign = 'left';

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('不同地图拥有专属气候与事件走向反转；换皿保留所有永久成就与滴管。', mx + 12, my + 44, mw - 24);

    const listTop = my + 54;
    const listBottom = my + mh - 46;
    const gap = 6;
    const cardH = Math.floor((listBottom - listTop - gap * (MAPS.length - 1)) / MAPS.length);

    this.zones.mapCards = [];
    MAPS.forEach((m, idx) => {
      const r: Rect = { x: mx + 10, y: listTop + idx * (cardH + gap), width: mw - 20, height: cardH };
      this.zones.mapCards.push({ id: m.id, rect: r });
      const active = st.mapId === m.id;
      const explored = st.mapsPlayed.includes(m.id);

      this.drawPixelBox(ctx, r, active ? '#1b2c40' : '#141925', active ? m.accentColor : '#374151');

      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = m.accentColor;
      ctx.fillText(`${m.name}${active ? '（当前）' : ''}`, r.x + 10, r.y + 18, r.width - 116);

      ctx.textAlign = 'right';
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.fillStyle = explored ? '#4ade80' : '#fde047';
      ctx.fillText(`🌡${m.baseTemp}° ☢${m.baseRadiation}% ${explored ? '✓' : 'NEW'}`, r.x + r.width - 10, r.y + 17);
      ctx.textAlign = 'left';

      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      this.drawWrappedTextLeft(ctx, m.traitDesc, r.x + 10, r.y + 34, r.width - 20, 14, 2);
    });

    const rndRect: Rect = { x: mx + 32, y: my + mh - 36, width: mw - 64, height: 28 };
    this.zones.mapRandomBtn = rndRect;
    this.drawPixelBox(ctx, rndRect, '#1e293b', '#fde047');
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('🎲 随机换一张新培养皿开局', w / 2, rndRect.y + 18);
    ctx.textAlign = 'left';
  }

  private drawAchievementTreeModal(ctx: CanvasRenderingContext2D, w: number, h: number, topY: number): void {
    const st = this.engine.state;
    ctx.fillStyle = 'rgba(5,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mx = 10;
    const my = topY + 6;
    const mw = w - 20;
    const mh = Math.min(h - my - 14, 646);

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#1c1e24', '#646b7a');

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffff55';
    ctx.fillText(
      `🏆 永久成就 (${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}) · 标本 (${st.endingsSeen.length}/10)`,
      mx + 12,
      my + 24,
      mw - 58,
    );

    const closeRect: Rect = { x: mx + mw - 36, y: my + 8, width: 26, height: 24 };
    this.zones.achCloseBtn = closeRect;
    this.drawPixelBox(ctx, closeRect, '#2d1a24', '#fb7185');
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#ffe4e6';
    ctx.textAlign = 'center';
    ctx.fillText('×', closeRect.x + 13, closeRect.y + 17);

    const tabs: Array<{ key: ModalTab; label: string; color: string }> = [
      { key: 'evolve', label: '演化', color: '#4ade80' },
      { key: 'rivalry', label: '挑事', color: '#fbbf24' },
      { key: 'mutate', label: '变异', color: '#38bdf8' },
      { key: 'rebel', label: '反噬', color: '#e879f9' },
      { key: 'specimens', label: '标本', color: '#fb7185' },
    ];
    const tabY = my + 36;
    const tabGap = 4;
    const tabW = Math.floor((mw - 20 - tabGap * 4) / 5);
    this.zones.achTabs = [];
    tabs.forEach((tb, idx) => {
      const r: Rect = { x: mx + 10 + idx * (tabW + tabGap), y: tabY, width: tabW, height: 24 };
      this.zones.achTabs.push({ tab: tb.key, rect: r });
      const active = this.activeModalTab === tb.key;
      this.drawPixelBox(ctx, r, active ? '#283144' : '#14171f', active ? tb.color : '#394152');
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = active ? tb.color : '#94a3b8';
      ctx.fillText(tb.label, r.x + tabW / 2, r.y + 16);
    });
    ctx.textAlign = 'left';

    const bodyTop = tabY + 30;
    const bodyBottom = my + mh - 36;
    const bodyH = bodyBottom - bodyTop;

    if (this.activeModalTab === 'specimens') {
      const colW = Math.floor((mw - 26) / 2);
      const rowH = Math.floor((bodyH - 16) / 5);
      ENDING_LIST.forEach((end, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const rx = mx + 10 + col * (colW + 6);
        const ry = bodyTop + row * (rowH + 4);
        const seen = st.endingsSeen.includes(end.id);
        this.drawPixelBox(ctx, { x: rx, y: ry, width: colW, height: rowH }, seen ? '#1e2636' : '#13151c', seen ? end.color : '#333a48');
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillStyle = seen ? end.color : '#64748b';
        ctx.fillText(seen ? end.title.replace('结局：', '') : `标本 #${i + 1} ???`, rx + 8, ry + 16, colW - 14);
        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = seen ? '#cbd5e1' : '#64748b';
        this.drawWrappedTextLeft(ctx, seen ? end.tag : end.hint, rx + 8, ry + 30, colW - 14, 12, 3);
      });
    } else {
      // 9 MC Achievements per branch!
      const list = ACHIEVEMENTS.filter((a) => a.branch === this.activeModalTab);
      const gapY = 4;
      const itemH = Math.floor((bodyH - (list.length - 1) * gapY) / list.length);

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx + 25, bodyTop + 12);
      ctx.lineTo(mx + 25, bodyBottom - 12);
      ctx.stroke();

      list.forEach((ach, idx) => {
        const iy = bodyTop + idx * (itemH + gapY);
        const unlocked = st.unlockedAchievements.includes(ach.id);
        const r: Rect = { x: mx + 10, y: iy, width: mw - 20, height: itemH };
        this.drawPixelBox(
          ctx,
          r,
          unlocked ? (ach.isChallenge ? '#2b153b' : '#252a36') : '#13151b',
          unlocked ? (ach.isChallenge ? '#c084fc' : '#facc15') : '#333a48',
        );

        drawSprite(ctx, `ach_${ach.iconKey}`, spriteForAchievementIcon(ach.iconKey), r.x + 19, r.y + itemH / 2, 1.85, true);

        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillStyle = unlocked ? (ach.isChallenge ? '#e879f9' : '#ffff55') : '#64748b';
        ctx.fillText(unlocked ? ach.title : '???（未达成）', r.x + 36, r.y + 15, r.width - 114);

        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = unlocked ? '#e2e8f0' : '#64748b';
        ctx.fillText(ach.desc, r.x + 36, r.y + Math.min(itemH - 7, 30), r.width - 42);

        if (ach.unlockDropperId) {
          ctx.textAlign = 'right';
          ctx.font = 'bold 9px system-ui, sans-serif';
          ctx.fillStyle = unlocked ? '#4ade80' : '#fde047';
          ctx.fillText(
            `${unlocked ? '已解' : '解锁'}:${DROPPER_BY_ID[ach.unlockDropperId].shortName}`,
            r.x + r.width - 7,
            r.y + 15,
          );
          ctx.textAlign = 'left';
        }
      });
    }

    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`第 ${st.totalRuns} 皿 · 地图 ${st.mapsPlayed.length}/${MAPS.length} · 永久保存`, mx + 12, my + mh - 14);

    const resetW = st.confirmResetMeta ? 116 : 84;
    const resetRect: Rect = { x: mx + mw - resetW - 10, y: my + mh - 28, width: resetW, height: 22 };
    this.zones.achResetBtn = resetRect;
    this.drawPixelBox(ctx, resetRect, st.confirmResetMeta ? '#4c0519' : '#1b1f2b', st.confirmResetMeta ? '#fb7185' : '#475569');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = st.confirmResetMeta ? '#fecdd3' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(st.confirmResetMeta ? '再点确认清空!' : '重置永久档', resetRect.x + resetW / 2, resetRect.y + 15);
    ctx.textAlign = 'left';
  }

  private drawEndingModal(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const st = this.engine.state;
    const cfg = ENDINGS[st.ending ?? 'master'];
    const mapCfg = MAP_BY_ID[st.mapId];
    ctx.fillStyle = 'rgba(6,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mw = Math.min(w - 24, 344);
    const mh = 320;
    const mx = Math.floor((w - mw) / 2);
    const my = Math.floor((h - mh) / 2);

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#151b28', cfg.color);

    ctx.textAlign = 'center';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillStyle = cfg.color;
    ctx.fillText(`SPECIMEN #0${st.totalRuns} · ${mapCfg.shortName} · ${cfg.tag}`, w / 2, my + 28);

    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cfg.title, w / 2, my + 60);

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    this.drawWrappedText(ctx, cfg.desc, w / 2, my + 88, mw - 34, 18, 3);

    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`历时 ${st.year} 年 · 永久成就 ${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}`, w / 2, my + 162);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`结局标本 ${st.endingsSeen.length}/10 · 累计星数 ${fmtNum(st.lifetimeFaith)}`, w / 2, my + 182);
    ctx.fillStyle = '#4ade80';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('✓ 成就、滴管、已探地图与标本均已永久保存', w / 2, my + 206);

    const btnW = Math.floor((mw - 34) / 2);
    const btn1: Rect = { x: mx + 12, y: my + 236, width: btnW, height: 44 };
    const btn2: Rect = { x: mx + 22 + btnW, y: my + 236, width: btnW, height: 44 };
    this.zones.restartBtn = btn1;
    this.zones.endingSwitchMapBtn = btn2;

    this.drawPixelBox(ctx, btn1, '#163554', '#38bdf8');
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('🔄 同图再开', btn1.x + btnW / 2, btn1.y + 27);

    this.drawPixelBox(ctx, btn2, '#1f2b3d', '#fde047');
    ctx.fillStyle = '#fde047';
    ctx.fillText('🗺 换张地图', btn2.x + btnW / 2, btn2.y + 27);
    ctx.textAlign = 'left';
  }

  private drawPixelBox(ctx: CanvasRenderingContext2D, r: Rect, fill: string, border: string): void {
    ctx.fillStyle = '#090c12';
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.fillStyle = border;
    ctx.fillRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2);
    ctx.fillStyle = fill;
    ctx.fillRect(r.x + 3, r.y + 3, r.width - 6, r.height - 6);
  }

  private drawBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    danger: boolean,
    minX?: number,
    maxX?: number,
  ): void {
    ctx.font = 'bold 10px system-ui, sans-serif';
    const tw = Math.min(188, ctx.measureText(text).width + 12);
    let bx = Math.round(x - tw / 2);
    if (minX !== undefined && maxX !== undefined) {
      bx = Math.max(Math.round(minX), Math.min(Math.round(maxX - tw), bx));
    }
    const by = Math.round(y - 20);
    ctx.fillStyle = danger ? '#4c0519' : 'rgba(15,23,42,0.92)';
    ctx.fillRect(bx, by, tw, 17);
    ctx.strokeStyle = danger ? '#fb7185' : '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, 16);
    ctx.fillStyle = danger ? '#fecdd3' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + tw / 2, by + 12, tw - 8);
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    y: number,
    maxW: number,
    lineH: number,
    maxLines: number,
  ): void {
    let line = '';
    let curY = y;
    let lines = 0;
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line.length > 0) {
        ctx.fillText(line, cx, curY);
        lines += 1;
        if (lines >= maxLines) return;
        line = ch;
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line && lines < maxLines) ctx.fillText(line, cx, curY);
  }

  private drawWrappedTextLeft(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxW: number,
    lineH: number,
    maxLines: number,
  ): void {
    let line = '';
    let curY = y;
    let lines = 0;
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line.length > 0) {
        ctx.fillText(line, x, curY);
        lines += 1;
        if (lines >= maxLines) return;
        line = ch;
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line && lines < maxLines) ctx.fillText(line, x, curY);
  }
}
