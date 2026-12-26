import {
  ACHIEVEMENTS,
  DROPPERS,
  DROPPER_BY_ID,
  ERAS,
  LAB_UPGRADES,
  LAW_BY_ID,
  MAPS,
  MAP_BY_ID,
  SEASON_BY_ID,
} from '../core/config';
import { ENDING_LIST, ENDINGS } from '../core/dialogue';
import type { GameEngine } from '../core/engine';
import { EVENT_BY_ID } from '../core/events';
import { WORLD_RADIUS } from '../core/terrain';
import type {
  AchievementBranch,
  DropperId,
  FactionId,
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
  guideBtn: Rect;
  muteBtn: Rect;
  dishTabs: Array<{ index: number; rect: Rect }>;
  addDishBtn: Rect;
  switchMapBtn: Rect;
  climatePillBtn: Rect;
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
  guideCloseBtn: Rect;
  guideReplayTutBtn: Rect;
  tutNextBtn: Rect;
  tutSkipBtn: Rect;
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
  clear: { icon: '☀', name: '晴', color: '#fde047' },
  acid_rain: { icon: '🌧', name: '酸雨', color: '#a3e635' },
  smog_fog: { icon: '🌫', name: '雾', color: '#94a3b8' },
  aurora: { icon: '🌌', name: '极光', color: '#4ade80' },
  mag_storm: { icon: '⚡', name: '磁暴', color: '#c084fc' },
  blizzard: { icon: '❄', name: '雪', color: '#93c5fd' },
};

const EMPTY_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };

const COMBO_RECIPES: Array<{ title: string; formula: string; color: string }> = [
  { title: '💥 油火爆燃', formula: '[黑油/炼油厂] + [火花/落雷] → 爆产熵 +36◈', color: '#f97316' },
  { title: '❄ 热冲击凝晶', formula: '温度≥40°C 或热区放 [降温] → +18★ +34◈ 降躁', color: '#67e8f9' },
  { title: '⚡ 基因过载', formula: '[落雷] 劈黑油工/孢子怪 → 进化义体 +48◈', color: '#38bdf8' },
  { title: '⚔ 全面圣战', formula: '[图腾/方尖碑] 旁放 [谣言] → 跨族混战 +46◈', color: '#fb7185' },
  { title: '🧬 跨皿杂交', formula: '[移液] 吸取样本切换培养皿滴入 → +88◈ +16★', color: '#2dd4bf' },
  { title: '🔥❄ 冰火奇点', formula: '雪民移液入火山 / 黑油移液入碎冰 → +160◈ +28★', color: '#fde047' },
  { title: '🧬 抗体跃迁', formula: '人群≥14放 [噬菌] → 淘汰弱体进化爆发 +56◈', color: '#a3e635' },
];

export class GameRenderer {
  private readonly engine: GameEngine;
  private readonly adapter: PlatformAdapter;
  private ctx: CanvasRenderingContext2D | null = null;
  private animTime = 0;
  private activeModalTab: ModalTab = 'evolve';

  zones: HudHitZones = {
    trophyBtn: { ...EMPTY_RECT },
    upgradeBtn: { ...EMPTY_RECT },
    guideBtn: { ...EMPTY_RECT },
    muteBtn: { ...EMPTY_RECT },
    dishTabs: [],
    addDishBtn: { ...EMPTY_RECT },
    switchMapBtn: { ...EMPTY_RECT },
    climatePillBtn: { ...EMPTY_RECT },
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
    guideCloseBtn: { ...EMPTY_RECT },
    guideReplayTutBtn: { ...EMPTY_RECT },
    tutNextBtn: { ...EMPTY_RECT },
    tutSkipBtn: { ...EMPTY_RECT },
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
        this.engine.toggleMapModal(true, 'switch');
      }
      return true;
    }

    if (st.tutorialStep > 0) {
      if (hitRect(this.zones.tutSkipBtn, x, y)) {
        this.engine.skipTutorial();
      } else if (hitRect(this.zones.tutNextBtn, x, y)) {
        this.engine.advanceTutorial();
      }
      return true;
    }

    if (st.guideModalOpen) {
      if (hitRect(this.zones.guideCloseBtn, x, y)) {
        this.engine.toggleGuideModal(false);
        return true;
      }
      if (hitRect(this.zones.guideReplayTutBtn, x, y)) {
        this.engine.restartTutorial();
        return true;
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
          if (st.mapModalMode === 'switch' && mc.id === st.mapId) this.engine.toggleMapModal(false);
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
    if (hitRect(this.zones.guideBtn, x, y)) {
      this.engine.toggleGuideModal(true);
      return true;
    }
    if (hitRect(this.zones.muteBtn, x, y)) {
      this.engine.toggleMute();
      return true;
    }

    // Multi-dish tab switching + add new dish + map switch + climate detail toggle
    for (const dt of this.zones.dishTabs) {
      if (hitRect(dt.rect, x, y)) {
        if (dt.index === st.activeDishIndex) {
          this.engine.toggleMapModal(true, 'switch');
        } else {
          this.engine.switchDish(dt.index);
        }
        return true;
      }
    }
    if (hitRect(this.zones.addDishBtn, x, y)) {
      this.engine.openNewDishModal();
      return true;
    }
    if (hitRect(this.zones.climatePillBtn, x, y)) {
      st.envDetailExpanded = !st.envDetailExpanded;
      this.engine.sfx.playTap();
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

    // Clicking anywhere else closes expanded climate card
    if (st.envDetailExpanded) {
      st.envDetailExpanded = false;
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

    const topHudH = 54;
    const topHudY = Math.max(8, safe.top + 4);
    const dishBarY = topHudY + topHudH + 2;
    const objBarY = dishBarY + 25;
    const toastY = objBarY + 24;
    const bottomDockH = 132 + safe.bottom;
    const bottomDockY = height - bottomDockH;

    const playTop = toastY + 12;
    const playBottom = bottomDockY - 8;
    const availH = Math.max(170, playBottom - playTop);
    const dishR = Math.floor(Math.min(width * 0.455, availH * 0.485));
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
    this.drawDishTabBar(ctx, width, dishBarY);
    this.drawObjectiveBar(ctx, width, objBarY);
    this.drawBottomZone(ctx, width, height, bottomDockY, safe.bottom);

    if (st.envDetailExpanded) {
      this.drawClimateDetailCard(ctx, width, dishBarY + 26);
    }

    if (rebel) {
      this.drawRebellionEntities(ctx, width, bottomDockY);
    }
    this.drawEraserTrail(ctx);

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
    if (st.guideModalOpen) {
      this.drawGuideModal(ctx, width, height, topHudY);
    }
    if (st.tutorialStep > 0 && st.phase !== 'ending') {
      this.drawTutorialOverlay(ctx, width, height, topHudY, dishBarY, bottomDockY);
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

  private drawTopHud(ctx: CanvasRenderingContext2D, w: number, y: number, h: number, capsule: Rect): void {
    const st = this.engine.state;
    const eraCfg = ERAS[st.era];

    const trophyRect: Rect = { x: 6, y: y + 4, width: 38, height: 38 };
    const upgradeRect: Rect = { x: 47, y: y + 4, width: 30, height: 38 };
    const guideRect: Rect = { x: 80, y: y + 4, width: 24, height: 38 };
    const muteRect: Rect = { x: 107, y: y + 4, width: 22, height: 38 };
    this.zones.trophyBtn = trophyRect;
    this.zones.upgradeBtn = upgradeRect;
    this.zones.guideBtn = guideRect;
    this.zones.muteBtn = muteRect;

    this.drawPixelBox(ctx, trophyRect, '#1b2232', '#475569');
    drawSprite(ctx, 'trophy', EXTRA_SPRITES.trophy, trophyRect.x + 19, trophyRect.y + 14, 1.9, true);
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(`${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}`, trophyRect.x + 19, trophyRect.y + 34);

    const canBuyLab = this.engine.hasAffordableLabUpgrade();
    this.drawPixelBox(
      ctx,
      upgradeRect,
      canBuyLab ? '#1c2b24' : '#1b2232',
      canBuyLab ? (Math.floor(this.animTime * 3) % 2 === 0 ? '#fde047' : '#4ade80') : '#475569',
    );
    drawSprite(ctx, 'flask_btn', EXTRA_SPRITES.flask, upgradeRect.x + 15, upgradeRect.y + 14, 1.9, true);
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.fillStyle = canBuyLab ? '#fef08a' : '#94a3b8';
    ctx.fillText('升级', upgradeRect.x + 15, upgradeRect.y + 34);

    this.drawPixelBox(ctx, guideRect, '#172336', '#38bdf8');
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('?', guideRect.x + 12, guideRect.y + 20);
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.fillText('攻略', guideRect.x + 12, guideRect.y + 34);

    this.drawPixelBox(ctx, muteRect, '#1b2232', '#475569');
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = st.muted ? '#64748b' : '#e2e8f0';
    ctx.fillText(st.muted ? '🔇' : '🔊', muteRect.x + 11, muteRect.y + 24);
    ctx.textAlign = 'left';

    const resX = 135;
    const maxW = Math.max(105, capsule.x - resX - 6);

    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillStyle = st.faith <= 6 ? '#fb7185' : '#fde047';
    ctx.fillText(`★${fmtNum(st.faith)}`, resX, y + 17);

    ctx.fillStyle = '#38bdf8';
    const entTxt = st.rebellion.active
      ? `压制 ${Math.round(st.rebellion.progress * 100)}%`
      : `◈${fmtNum(st.entropy)}/${eraCfg.entropyGoal}`;
    ctx.fillText(entTxt, resX + 54, y + 17, Math.max(50, maxW - 54));

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = st.rebellion.active ? '#fda4af' : '#cbd5e1';
    const subTxt = st.rebellion.active
      ? `皿体 ${Math.round(st.dishIntegrity)}% · 破壁终局`
      : `第${st.year}年 · ${eraCfg.name}`;
    ctx.fillText(subTxt, resX, y + 32, maxW);

    const barW = Math.min(maxW, 146);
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

  /**
   * Decluttered Multi-Dish Workbench Tabs + Compact Climate Summary Pill (click to expand details).
   */
  private drawDishTabBar(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const st = this.engine.state;
    ctx.fillStyle = 'rgba(13,18,29,0.94)';
    ctx.fillRect(0, y, w, 24);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, y + 23, w, 1);

    this.zones.dishTabs = [];
    let curX = 6;
    const nums = ['①', '②', '③'];

    st.dishes.forEach((slot, idx) => {
      const mCfg = MAP_BY_ID[slot.mapId];
      const active = idx === st.activeDishIndex;
      const alert = !active && (slot.activeEvent !== null || slot.rebellion.active);
      const tabW = 70;
      const r: Rect = { x: curX, y: y + 2, width: tabW, height: 20 };
      this.zones.dishTabs.push({ index: idx, rect: r });

      this.drawPixelBox(
        ctx,
        r,
        active ? '#1a2c42' : '#131926',
        alert ? '#f59e0b' : active ? mCfg.accentColor : '#334155',
      );
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = active ? mCfg.accentColor : '#94a3b8';
      ctx.fillText(`${nums[idx]}${mCfg.shortName}`, r.x + 6, r.y + 13, tabW - 18);

      if (alert) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillText('!', r.x + tabW - 10, r.y + 13);
      } else if (active) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '8px ui-monospace, monospace';
        ctx.fillText('▾', r.x + tabW - 10, r.y + 13);
      }
      curX += tabW + 4;
    });

    if (st.dishes.length < 3) {
      const cost = this.engine.getNewDishCost();
      const addW = cost === 0 ? 64 : 68;
      const r: Rect = { x: curX, y: y + 2, width: addW, height: 20 };
      this.zones.addDishBtn = r;
      const free = cost === 0;
      this.drawPixelBox(ctx, r, free ? '#162f28' : '#182030', free ? '#4ade80' : '#475569');
      ctx.textAlign = 'center';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = free ? '#4ade80' : st.faith >= cost ? '#fde047' : '#94a3b8';
      ctx.fillText(free ? '+免费新皿' : `+新皿${cost}★`, r.x + addW / 2, r.y + 13);
      ctx.textAlign = 'left';
    } else {
      this.zones.addDishBtn = { ...EMPTY_RECT };
    }

    // Compact Climate & Details Pill on right (click to toggle full telemetry card!)
    const sCfg = SEASON_BY_ID[st.season];
    const wInfo = WEATHER_LABELS[st.weather];
    const pillW = 94;
    const pillRect: Rect = { x: w - pillW - 6, y: y + 2, width: pillW, height: 20 };
    this.zones.climatePillBtn = pillRect;
    this.drawPixelBox(ctx, pillRect, st.envDetailExpanded ? '#1d2d44' : '#141c2c', st.envDetailExpanded ? '#38bdf8' : '#334155');
    ctx.textAlign = 'center';
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.fillStyle = sCfg.color;
    ctx.fillText(`${sCfg.icon}${sCfg.shortName} ${Math.round(st.temperature)}° ${wInfo.icon}▾`, pillRect.x + pillW / 2, pillRect.y + 13);
    ctx.textAlign = 'left';
  }

  private drawClimateDetailCard(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const st = this.engine.state;
    const mapCfg = MAP_BY_ID[st.mapId];
    const sCfg = SEASON_BY_ID[st.season];
    const wInfo = WEATHER_LABELS[st.weather];
    const cw = Math.min(w - 20, 290);
    const ch = 104;
    const cx = w - cw - 8;
    this.drawPixelBox(ctx, { x: cx, y, width: cw, height: ch }, 'rgba(13,19,32,0.97)', '#38bdf8');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = mapCfg.accentColor;
    ctx.fillText(`${mapCfg.name}（${mapCfg.topologyTag}）`, cx + 10, y + 18);

    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`温度 ${Math.round(st.temperature)}°C  ·  辐射 ${Math.round(st.radiation)}%  ·  雾霾 ${Math.round(st.smogLevel * 100)}%`, cx + 10, y + 36);
    ctx.fillStyle = st.schism >= 60 || st.unrest >= 55 ? '#fb923c' : '#cbd5e1';
    ctx.fillText(`分裂 ${Math.round(st.schism)}%  ·  躁动 ${Math.round(st.unrest)}%  ·  居民 ${st.citizens.length}/${this.engine.maxCitizensCap()}`, cx + 10, y + 53);

    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = sCfg.color;
    ctx.fillText(`当前季节：${sCfg.icon}${sCfg.name}（${sCfg.desc}）· 天气:${wInfo.name}`, cx + 10, y + 71, cw - 18);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`提示：点上方当前皿标签可换地图；高躁动(>50%)会削减★产出`, cx + 10, y + 89, cw - 18);
  }

  /**
   * Crystal-Clear Single-Line Live Objective OR Juicy Combo Banner right above the dish!
   */
  private drawObjectiveBar(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const st = this.engine.state;
    const combo = st.comboBanner;
    const isRebel = st.rebellion.active;

    const bg = combo ? '#241a0d' : isRebel ? '#330c18' : 'rgba(15,23,42,0.9)';
    const border = combo ? combo.color : isRebel ? '#fb7185' : '#26344b';
    const r: Rect = { x: 6, y, width: w - 12, height: 22 };
    this.drawPixelBox(ctx, r, bg, border);

    ctx.textAlign = 'center';
    ctx.font = combo || isRebel ? 'bold 10px system-ui, sans-serif' : '10px system-ui, sans-serif';
    ctx.fillStyle = combo ? combo.color : isRebel ? '#fecdd3' : '#bae6fd';
    const text = combo ? `⚡ 连锁反应：${combo.text}` : this.engine.getObjectiveText();
    ctx.fillText(text, w / 2, y + 14, r.width - 14);
    ctx.textAlign = 'left';
  }

  private drawPetriDish(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    const st = this.engine.state;
    const t = this.animTime;
    const rebel = st.rebellion.active;
    const frozen = this.engine.isSeaFrozen();
    const mapCfg = MAP_BY_ID[st.mapId];
    const scale = (r * 2) / (WORLD_RADIUS * 2);

    const factionColor = (fac: FactionId): string => mapCfg.factions.find((f) => f.id === fac)?.color ?? '#facc15';

    const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r + 18);
    halo.addColorStop(0, rebel ? 'rgba(244,63,94,0.36)' : frozen ? 'rgba(147,197,253,0.32)' : 'rgba(56,189,248,0.18)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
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
    const baseTerrain = rebel
      ? this.engine.terrain.canvasRebel
      : frozen
        ? this.engine.terrain.canvasIce
        : this.engine.terrain.canvasNormal;
    ctx.drawImage(baseTerrain, cx - r, cy - r, r * 2, r * 2);

    if (!rebel && !frozen && st.smogLevel > 0.1) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, st.smogLevel * 0.65);
      ctx.drawImage(this.engine.terrain.canvasSmog, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    }

    // Shore shimmer
    if (!frozen) {
      const shimmerCol = rebel
        ? 'rgba(251,113,133,0.65)'
        : st.mapId === 'volcanic_rift'
          ? 'rgba(253,224,71,0.75)'
          : st.mapId === 'fungal_network'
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

    // Multi-span bridges across archipelago/atoll/glacier/volcanic
    if (st.bridgeBuilt) {
      for (const sp of this.engine.terrain.bridges) {
        const p1 = this.engine.worldToScreen(sp.from.x, sp.from.y);
        const p2 = this.engine.worldToScreen(sp.to.x, sp.to.y);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 4;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const sprScale = Math.max(1.5, Math.min(2.3, scale * 0.84));
    for (const tr of this.engine.terrain.trees) {
      const pt = this.engine.worldToScreen(tr.x, tr.y);
      const sprite = EXTRA_SPRITES[tr.kind] ?? EXTRA_SPRITES.pine;
      drawSprite(ctx, `dec_${tr.kind}`, sprite, pt.sx, pt.sy, sprScale * 0.82, true);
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

      // Highlight Rebel Turrets explicitly in Stage IV so players know to erase/zap them!
      if (b.type === 'turret') {
        ctx.strokeStyle = Math.floor(t * 8) % 2 === 0 ? '#f43f5e' : '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.fillStyle = '#fecdd3';
        ctx.textAlign = 'center';
        ctx.fillText('擦掉炮台!', pt.sx, pt.sy - 14);
        ctx.textAlign = 'left';
      } else if (
        b.type === 'totem' ||
        b.type === 'bonfire' ||
        b.type === 'furnace' ||
        b.type === 'cyber_spire' ||
        b.type === 'spore_hive' ||
        b.type === 'monolith'
      ) {
        const gr = ctx.createRadialGradient(pt.sx, pt.sy, 2, pt.sx, pt.sy, b.type === 'monolith' ? 30 : 22);
        const col =
          b.type === 'furnace' || b.type === 'cyber_spire'
            ? 'rgba(56,189,248,0.34)'
            : b.type === 'spore_hive'
              ? 'rgba(192,132,252,0.36)'
              : 'rgba(253,224,71,0.34)';
        gr.addColorStop(0, col);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, b.type === 'monolith' ? 30 : 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Anomaly Crates
    for (const a of st.anomalies) {
      const pt = this.engine.worldToScreen(a.x, a.y);
      const bob = Math.sin(a.bobPhase) * 2.5;
      const haloR = 13 + Math.sin(t * 6) * 2.5;
      const g = ctx.createRadialGradient(pt.sx, pt.sy + bob, 2, pt.sx, pt.sy + bob, haloR);
      g.addColorStop(0, 'rgba(253,224,71,0.58)');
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

    // Citizens with crisp Faction color badge dots so multi-tribes stand out!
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

      // Tiny tribe color pip above citizen
      ctx.fillStyle = factionColor(c.faction);
      ctx.fillRect(Math.round(pt.sx - 1), Math.round(pt.sy + bob + lift - 10), 3, 2);
    }

    // Crisp territory labels rendered above citizens so wandering sprites never clip text!
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const fac of mapCfg.factions) {
      const center = this.engine.terrain.factionCenters[fac.id];
      if (!center) continue;
      const pt = this.engine.worldToScreen(center.x, center.y - 15);
      ctx.fillStyle = 'rgba(8,12,22,0.62)';
      ctx.fillRect(pt.sx - 20, pt.sy - 9, 40, 12);
      ctx.fillStyle = fac.color;
      ctx.fillText(fac.name, pt.sx, pt.sy);
    }
    ctx.textAlign = 'left';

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

    this.drawSeasonOverlay(ctx, cx, cy, r, st.season, t);
    this.drawWeatherOverlay(ctx, cx, cy, r, st.weather, t);

    for (const p of st.particles) {
      const pt = this.engine.worldToScreen(p.x, p.y);
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, (1 - alpha) * 44 + 6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        const sz = Math.max(2, Math.round(p.size * 1.6));
        ctx.fillRect(Math.round(pt.sx), Math.round(pt.sy), sz, sz);
      }
      ctx.restore();
    }

    if (this.engine.pointer.down && this.engine.pointer.insideDish && st.selectedDropper !== 'eraser') {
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
      ctx.strokeStyle = st.selectedDropper ? DROPPER_BY_ID[st.selectedDropper].color : '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(aim.sx, aim.sy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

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

  private drawEraserTrail(ctx: CanvasRenderingContext2D): void {
    const trail = this.engine.state.eraserTrail;
    if (trail.length < 2) return;
    ctx.save();
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      ctx.strokeStyle = `rgba(244,114,182,${Math.min(1, b.life * 3)})`;
      ctx.lineWidth = 10 * (b.life / 0.35);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSeasonOverlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, season: SeasonType, t: number): void {
    ctx.save();
    if (season === 'spring') {
      ctx.fillStyle = 'rgba(134,239,172,0.55)';
      for (let i = 0; i < 10; i++) {
        ctx.fillRect(Math.round(cx - r + ((i * 59 + t * 18) % (r * 2))), Math.round(cy - r + ((i * 43 + t * 22) % (r * 2))), 2, 2);
      }
    } else if (season === 'summer') {
      ctx.fillStyle = 'rgba(251,191,36,0.06)';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    } else if (season === 'autumn') {
      ctx.fillStyle = 'rgba(251,146,60,0.7)';
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(Math.round(cx - r + ((i * 47 + t * 26) % (r * 2))), Math.round(cy - r + ((i * 37 + t * 34) % (r * 2))), 3, 2);
      }
    } else if (season === 'winter') {
      ctx.fillStyle = 'rgba(224,242,254,0.62)';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(Math.round(cx - r + ((i * 53 + t * 14) % (r * 2))), Math.round(cy - r + ((i * 31 + t * 36) % (r * 2))), 2, 2);
      }
    } else if (season === 'anomaly') {
      ctx.fillStyle = 'rgba(232,121,249,0.08)';
      ctx.fillRect(cx - r, cy - r + ((t * 48) % (r * 2)), r * 2, 6);
    }
    ctx.restore();
  }

  private drawWeatherOverlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, weather: WeatherType, t: number): void {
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
        ctx.fillRect(Math.round(cx - r + ((i * 41 + t * 38) % (r * 2))), Math.round(cy - r + ((i * 29 + t * 72) % (r * 2))), 2, 2);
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
    } else if (weather === 'mag_storm' && Math.sin(t * 14) > 0.78) {
      ctx.fillStyle = 'rgba(192,132,252,0.14)';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  private drawBottomZone(ctx: CanvasRenderingContext2D, w: number, h: number, y: number, safeBottom: number): void {
    const st = this.engine.state;
    ctx.fillStyle = '#111622';
    ctx.fillRect(0, y, w, h - y);
    ctx.fillStyle = '#2c374e';
    ctx.fillRect(0, y, w, 2);

    const row1Y = y + 7;
    const speedW = 24;
    const speedGap = 3;
    const speedTotalW = speedW * 5 + speedGap * 4;
    const speedStartX = w - 6 - speedTotalW;

    const pillW = Math.max(115, speedStartX - 12);
    const selCfg = st.selectedDropper ? DROPPER_BY_ID[st.selectedDropper] : null;
    ctx.fillStyle = '#192234';
    ctx.fillRect(6, row1Y, pillW, 24);
    ctx.strokeStyle = selCfg ? selCfg.color : '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(6.5, row1Y + 0.5, pillW - 1, 23);

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = selCfg ? '#fef08a' : '#7dd3fc';
    const modeStr = selCfg
      ? `${selCfg.shortName}：${selCfg.comboHint}`
      : '✋ 空手：点吸光球 / 按住聚光 / 拖人跨族 / 点盲盒';
    ctx.fillText(modeStr, 11, row1Y + 15, pillW - 8);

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
      this.drawPixelBox(ctx, r, active ? '#163250' : '#1b2232', locked ? '#f43f5e' : active ? '#38bdf8' : '#475569');
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = locked ? '#fda4af' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, r.x + r.width / 2, r.y + 16);
      if (locked) drawSprite(ctx, 'padlock', EXTRA_SPRITES.padlock, r.x + r.width - 3, r.y + 4, 1.4, true);
    });
    ctx.textAlign = 'left';

    const row2Y = y + 37;
    const pageW = 68;
    const pageRect: Rect = { x: w - 6 - pageW, y: row2Y - 2, width: pageW, height: 19 };
    this.zones.pageBtn = pageRect;

    const otherUnlocked = DROPPERS.some(
      (d, idx) => Math.floor(idx / 6) !== st.dockPage && st.unlockedDroppers.includes(d.id),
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
    ctx.fillText(`滴管 ${st.dockPage + 1}/3 ▸`, pageRect.x + pageW / 2, pageRect.y + 13);
    ctx.textAlign = 'left';

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = st.rebellion.active ? '#fda4af' : '#94a3b8';
    ctx.fillText(st.chronicle, 8, row2Y + 11, w - pageW - 18);

    // 6 Thumb-Friendly Dropper Slots across 3 Pages (18 Droppers Total; Page 1 ALL Unlocked!)
    const slotY = y + 60;
    const slotH = 62;
    const padX = 6;
    const gap = 4;
    const slotW = Math.floor((w - padX * 2 - gap * 5) / 6);
    const slice = DROPPERS.slice(st.dockPage * 6, st.dockPage * 6 + 6);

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
      const hasPipetteSample = cfg.id === 'pipette' && Boolean(st.pipetteSample);

      ctx.save();
      if (tilted) {
        ctx.translate(r.x + r.width / 2, r.y + r.height / 2);
        ctx.rotate(-0.14);
        ctx.translate(-(r.x + r.width / 2), -(r.y + r.height / 2));
      }

      const bg = !unlocked ? '#121621' : selected ? '#16314f' : cfg.id === 'eraser' ? '#32142b' : hasPipetteSample ? '#113330' : '#1b2232';
      const border = tilted
        ? '#fb7185'
        : selected
          ? '#38bdf8'
          : hasPipetteSample
            ? '#2dd4bf'
            : cfg.id === 'eraser' && unlocked
              ? '#ec4899'
              : '#3d4860';
      this.drawPixelBox(ctx, r, bg, border);

      ctx.textAlign = 'center';
      if (!unlocked) {
        ctx.font = 'bold 15px ui-monospace, monospace';
        ctx.fillStyle = '#475569';
        ctx.fillText('?', r.x + r.width / 2, r.y + 28);
        ctx.font = '8px system-ui, sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText(cfg.unlockEra ? `时代${cfg.unlockEra + 1}解` : '成就解', r.x + r.width / 2, r.y + 49);
      } else {
        drawSprite(ctx, `drp_${cfg.id}`, DROPPER_SPRITES[cfg.id], r.x + r.width / 2, r.y + 19, 2.0, true);
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(hasPipetteSample ? '待注入' : cfg.shortName, r.x + r.width / 2, r.y + 41);
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.fillStyle = hasPipetteSample ? '#5eead4' : affordable ? '#fde047' : '#f87171';
        ctx.fillText(hasPipetteSample ? '免费滴' : `${liveCost}★`, r.x + r.width / 2, r.y + 54);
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
    const pulse = Math.floor(this.animTime * 6) % 2 === 0;

    for (const m of st.missiles) {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(Math.round(m.x - 3), Math.round(m.y - 3), 6, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(m.x - 1), Math.round(m.y - 1), 2, 2);
    }

    for (const u of st.ufos) {
      if (u.state === 'down') continue;
      // Pulsing red/pink target ring + unmistakable action label!
      ctx.strokeStyle = pulse ? '#f472b6' : '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(u.screenX, u.screenY, 20, 0, Math.PI * 2);
      ctx.stroke();

      drawSprite(ctx, 'ufo', EXTRA_SPRITES.ufo, u.screenX, u.screenY, 2.5, true);
      const hpW = 30;
      const frac = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = '#090c12';
      ctx.fillRect(u.screenX - hpW / 2, u.screenY - 22, hpW, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(u.screenX - hpW / 2, u.screenY - 22, Math.round(hpW * frac), 4);

      ctx.textAlign = 'center';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = '#fbcfe8';
      ctx.fillText(u.role === 'lock2x' ? '锁速飞碟!擦我' : '擦/点我!', u.screenX, u.screenY - 26);
      ctx.textAlign = 'left';
    }

    if (st.speed2xLocked) {
      ctx.fillStyle = 'rgba(244,63,94,0.92)';
      ctx.fillRect(w / 2 - 128, bottomDockY - 24, 256, 18);
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ 选[橡皮擦]划过红飞碟即可解锁加速并推进压制！', w / 2, bottomDockY - 11);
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
      this.drawBubble(ctx, sb.x, sb.y, sb.text, Boolean(sb.danger), 8, this.adapter.getLogicalSize().width - 8);
    }
    ctx.textAlign = 'left';
  }

  private drawMcToasts(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const toasts = this.engine.state.toasts;
    if (toasts.length === 0) return;

    const toast = toasts[toasts.length - 1];
    const isAch = Boolean(toast.iconKey);
    const tw = Math.min(w - 22, 318);
    const th = isAch ? 52 : 32;
    const tx = Math.floor((w - tw) / 2);

    const border = isAch
      ? toast.isChallenge
        ? '#c084fc'
        : '#facc15'
      : toast.tone === 'warn'
        ? '#f59e0b'
        : toast.tone === 'good'
          ? '#4ade80'
          : '#38bdf8';

    this.drawPixelBox(ctx, { x: tx, y, width: tw, height: th }, '#202228', border);

    if (isAch) {
      this.drawPixelBox(ctx, { x: tx + 7, y: y + 8, width: 34, height: 34 }, '#14161b', border);
      drawSprite(ctx, `ach_${toast.iconKey}`, spriteForAchievementIcon(toast.iconKey), tx + 24, y + 25, 2.2, true);
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = toast.isChallenge ? '#e879f9' : '#ffff55';
      ctx.fillText(toast.isChallenge ? '★ 挑战达成!' : '进度达成!', tx + 48, y + 16);
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(toast.text, tx + 48, y + 32, tw - 56);
      if (toast.subtitle) {
        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(toast.subtitle, tx + 48, y + 45, tw - 56);
      }
    } else {
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(toast.text, w / 2, y + 20, tw - 14);
      ctx.textAlign = 'left';
    }
  }

  /**
   * 4-Step Interactive Spotlight Onboarding Tutorial!
   */
  private drawTutorialOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    topHudY: number,
    dishBarY: number,
    bottomDockY: number,
  ): void {
    const step = this.engine.state.tutorialStep;
    ctx.fillStyle = 'rgba(4,8,16,0.78)';
    ctx.fillRect(0, 0, w, h);

    // Highlight box around the exact live UI element being taught
    let hi: Rect = { x: 132, y: topHudY + 2, width: 165, height: 48 };
    let title = '1/4 · 认识两大核心数值';
    let body = '★星数 = 投放滴管与升级的预算；◈熵值 = 文明演进进度。在绿色倒计时归零前把 ◈ 攒满，即可跨入新时代！';
    let cardY = dishBarY + 56;

    if (step === 2) {
      hi = { x: 4, y: bottomDockY + 56, width: w - 8, height: 68 };
      title = '2/4 · 滴管联动与多族群挑事';
      body = '第1页 6 款滴管开局直接可用！试试滴[黑油]再滴[火花]触发「💥油火爆燃」，或空手把小人拖到隔壁族群地盘引发冲突！';
      cardY = bottomDockY - 190;
    } else if (step === 3) {
      hi = { x: 4, y: dishBarY, width: w - 8, height: 26 };
      title = '3/4 · 多培养皿并行 + 事件链';
      body = '点上方[+新皿]可同时养最多 3 只不同地图的培养皿，用[移液]把雪民跨皿丢进火山触发「🔥❄冰火奇点」！事件选项均已明标具体数值与后续剧情链。';
      cardY = dishBarY + 46;
    } else if (step === 4) {
      hi = { x: w - 70, y: bottomDockY + 56, width: 64, height: 68 };
      title = '4/4 · 橡皮擦与破壁终局反杀';
      body = '【橡皮擦】平时能抹除雾霾、辐射与废建筑并回收 ★；进入第4时代「破壁终局」后，直接选【橡皮擦】划过红飞碟与叛军炮台，把压制推满 100% 即赢！';
      cardY = bottomDockY - 196;
    }

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.strokeRect(hi.x, hi.y, hi.width, hi.height);

    const mw = Math.min(w - 24, 344);
    const mh = 166;
    const mx = Math.floor((w - mw) / 2);
    const my = Math.max(86, Math.min(h - mh - 20, cardY));

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#131c2e', '#fde047');
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`🧪 新手引导 · ${title}`, mx + 14, my + 26);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    this.drawWrappedTextLeft(ctx, body, mx + 14, my + 48, mw - 28, 17, 4);

    const skipR: Rect = { x: mx + 14, y: my + mh - 40, width: 88, height: 28 };
    const nextR: Rect = { x: mx + mw - 134, y: my + mh - 40, width: 120, height: 28 };
    this.zones.tutSkipBtn = skipR;
    this.zones.tutNextBtn = nextR;

    this.drawPixelBox(ctx, skipR, '#1b2232', '#64748b');
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('跳过引导', skipR.x + skipR.width / 2, skipR.y + 18);

    this.drawPixelBox(ctx, nextR, '#163554', '#38bdf8');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(step < 4 ? '下一步 ▸' : '开始实验！', nextR.x + nextR.width / 2, nextR.y + 18);
    ctx.textAlign = 'left';
  }

  private drawGuideModal(ctx: CanvasRenderingContext2D, w: number, h: number, topY: number): void {
    ctx.fillStyle = 'rgba(5,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mx = 10;
    const my = topY + 12;
    const mw = w - 20;
    const mh = Math.min(h - my - 20, 520);
    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#141b28', '#38bdf8');

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('📖 玩法速查 & 7大化学连锁反应图鉴', mx + 12, my + 24, mw - 54);

    const closeR: Rect = { x: mx + mw - 36, y: my + 8, width: 26, height: 24 };
    this.zones.guideCloseBtn = closeR;
    this.drawPixelBox(ctx, closeR, '#2d1a24', '#fb7185');
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#ffe4e6';
    ctx.fillText('×', closeR.x + 13, closeR.y + 17);
    ctx.textAlign = 'left';

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('• ★星数花在滴管/升级/事件；◈熵值攒满自动进新时代', mx + 12, my + 46, mw - 24);
    ctx.fillText('• 橡皮擦：平时清污染回收★；终局划红飞碟与炮台反杀', mx + 12, my + 62, mw - 24);
    ctx.fillText('• 多培养皿：点顶部[+新皿]同时养3皿，用[移液]跨皿杂交', mx + 12, my + 78, mw - 24);

    let ry = my + 94;
    const rowH = Math.floor((mh - 148) / COMBO_RECIPES.length);
    COMBO_RECIPES.forEach((rec) => {
      const r: Rect = { x: mx + 10, y: ry, width: mw - 20, height: rowH - 4 };
      this.drawPixelBox(ctx, r, '#182133', rec.color);
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = rec.color;
      ctx.fillText(rec.title, r.x + 8, r.y + 15);
      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(rec.formula, r.x + 8, r.y + 30, r.width - 14);
      ry += rowH;
    });

    const repR: Rect = { x: mx + 36, y: my + mh - 38, width: mw - 72, height: 28 };
    this.zones.guideReplayTutBtn = repR;
    this.drawPixelBox(ctx, repR, '#163554', '#fde047');
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('🔄 重新播放 4 步交互新手教程', w / 2, repR.y + 18);
    ctx.textAlign = 'left';
  }

  private drawEventModal(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const st = this.engine.state;
    const evId = st.activeEvent;
    if (!evId) return;
    const ev = EVENT_BY_ID[evId];
    const choices = this.engine.getVisibleEventChoices(evId);
    const twist = ev.mapTwists?.[st.mapId];
    const mapCfg = MAP_BY_ID[st.mapId];

    ctx.fillStyle = 'rgba(6,10,18,0.78)';
    ctx.fillRect(0, 0, w, h);

    const mw = Math.min(w - 18, 360);
    const choiceH = 48;
    const twistH = twist ? 36 : 0;
    const mh = 112 + twistH + choices.length * (choiceH + 7);
    const mx = Math.floor((w - mw) / 2);
    const my = Math.floor((h - mh) / 2);

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#141a28', ev.chainLabel ? '#38bdf8' : '#f59e0b');

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = ev.chainLabel ? '#7dd3fc' : '#fbbf24';
    ctx.fillText(ev.chainLabel ? `🔗 ${ev.chainLabel}` : `🧪 ${mapCfg.name} · 突发事件`, w / 2, my + 20);

    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ev.title, w / 2, my + 41);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    this.drawWrappedText(ctx, ev.desc, w / 2, my + 60, mw - 26, 15, 3);

    let cursorY = my + 102;
    if (twist) {
      const tr: Rect = { x: mx + 12, y: cursorY - 4, width: mw - 24, height: 32 };
      this.drawPixelBox(ctx, tr, '#152434', mapCfg.accentColor);
      ctx.textAlign = 'left';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = mapCfg.accentColor;
      const txt = `[${mapCfg.shortName}特性] ${twist}`;
      const single = ctx.measureText(txt).width <= tr.width - 14;
      this.drawWrappedTextLeft(ctx, txt, tr.x + 8, single ? tr.y + 19 : tr.y + 13, tr.width - 14, 12, 2);
      cursorY += twistH;
    }

    this.zones.eventChoices = [];
    choices.forEach((ch, idx) => {
      const r: Rect = { x: mx + 12, y: cursorY + idx * (choiceH + 7), width: mw - 24, height: choiceH };
      this.zones.eventChoices.push({ id: ch.id, rect: r });

      const cost = ch.costFaith ?? 0;
      const canAfford = st.faith >= cost;
      const isMapSpecial = Boolean(ch.mapOnly);
      const borderCol = !canAfford ? '#7f1d1d' : isMapSpecial ? '#2dd4bf' : cost > 0 ? '#facc15' : ch.chainNextTag ? '#38bdf8' : '#475569';
      const fillCol = !canAfford ? '#17131a' : isMapSpecial ? '#132a2e' : '#1b2436';

      this.drawPixelBox(ctx, r, fillCol, borderCol);
      ctx.textAlign = 'left';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = !canAfford ? '#94a3b8' : isMapSpecial ? '#5eead4' : '#fef08a';
      ctx.fillText(ch.label, r.x + 10, r.y + 17, r.width - 82);

      if (cost > 0) {
        ctx.textAlign = 'right';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillStyle = canAfford ? '#fde047' : '#f87171';
        ctx.fillText(canAfford ? `-${cost}★` : `缺★(${cost})`, r.x + r.width - 10, r.y + 17);
        ctx.textAlign = 'left';
      } else if (ch.chainNextTag) {
        ctx.textAlign = 'right';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(ch.chainNextTag, r.x + r.width - 8, r.y + 17);
        ctx.textAlign = 'left';
      }

      // Explicit crisp numeric/mechanical consequences!
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = canAfford ? '#e2e8f0' : '#64748b';
      ctx.fillText(ch.effectSummary, r.x + 10, r.y + 36, r.width - 20);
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
    ctx.fillText('⚡ 文明跃迁 · 选 1 条永久生效的本局法则', w / 2, my + 22);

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
    const my = topY + 14;
    const mw = w - 20;
    const mh = Math.min(h - my - 24, 496);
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
    ctx.fillText('升级对所有打开的培养皿同时生效；催熟液可直接将 ★ 换成 ◈。', mx + 12, my + 45, mw - 24);

    const gridTop = my + 56;
    const gridH = mh - 70;
    const colW = Math.floor((mw - 28) / 2);
    const rowH = Math.floor((gridH - 16) / 3);

    this.zones.upgradeCards = [];
    LAB_UPGRADES.forEach((u, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const r: Rect = { x: mx + 10 + col * (colW + 8), y: gridTop + row * (rowH + 8), width: colW, height: rowH };
      this.zones.upgradeCards.push({ id: u.id, rect: r });

      const lv = st.labUpgrades[u.id] || 0;
      const maxed = lv >= u.maxLevel;
      const cost = this.engine.getLabUpgradeCost(u.id);
      const canBuy = !maxed && st.faith >= cost;

      this.drawPixelBox(ctx, r, canBuy ? '#1b2836' : '#131722', maxed ? '#334155' : canBuy ? u.color : '#334155');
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
    const isNewDish = st.mapModalMode === 'new_dish';
    ctx.fillStyle = 'rgba(5,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mx = 10;
    const my = topY + 10;
    const mw = w - 20;
    const mh = Math.min(h - my - 16, 590);
    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#151b26', isNewDish ? '#4ade80' : '#38bdf8');

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = isNewDish ? '#4ade80' : '#38bdf8';
    ctx.fillText(
      isNewDish ? `🧪 选择新培养皿地形（开启第 ${st.dishes.length + 1} 号皿）` : `🗺 切换培养皿地图 (${st.mapsPlayed.length}/${MAPS.length})`,
      mx + 12,
      my + 24,
      mw - 54,
    );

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
    ctx.fillText(
      isNewDish ? '多只培养皿同时运转！可搭配【移液管】跨皿杂交爆出巨额产熵。' : '6种地形拓扑与群族各不相同；换皿保留所有永久成就与滴管。',
      mx + 12,
      my + 42,
      mw - 24,
    );

    const listTop = my + 52;
    const listBottom = my + mh - 44;
    const gap = 5;
    const cardH = Math.floor((listBottom - listTop - gap * (MAPS.length - 1)) / MAPS.length);

    this.zones.mapCards = [];
    MAPS.forEach((m, idx) => {
      const r: Rect = { x: mx + 10, y: listTop + idx * (cardH + gap), width: mw - 20, height: cardH };
      this.zones.mapCards.push({ id: m.id, rect: r });
      const active = !isNewDish && st.mapId === m.id;
      const inLab = st.dishes.some((d) => d.mapId === m.id);

      this.drawPixelBox(ctx, r, active ? '#1b2c40' : '#141925', active ? m.accentColor : '#374151');
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = m.accentColor;
      ctx.fillText(`${m.name} · ${m.topologyTag}`, r.x + 10, r.y + 17, r.width - 96);

      ctx.textAlign = 'right';
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.fillStyle = inLab ? '#4ade80' : '#fde047';
      ctx.fillText(inLab ? '在桌' : `🌡${m.baseTemp}° ☢${m.baseRadiation}%`, r.x + r.width - 10, r.y + 17);
      ctx.textAlign = 'left';

      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      this.drawWrappedTextLeft(ctx, m.traitDesc, r.x + 10, r.y + 32, r.width - 20, 13, 2);
    });

    const rndRect: Rect = { x: mx + 32, y: my + mh - 36, width: mw - 64, height: 28 };
    this.zones.mapRandomBtn = rndRect;
    this.drawPixelBox(ctx, rndRect, '#1e293b', '#fde047');
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(isNewDish ? '🎲 随机开启一只新地图培养皿' : '🎲 随机换一张地图重开', w / 2, rndRect.y + 18);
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
    ctx.fillText(`🏆 永久成就 (${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}) · 标本 (${st.endingsSeen.length}/10)`, mx + 12, my + 24, mw - 58);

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
    const tabW = Math.floor((mw - 36) / 5);
    this.zones.achTabs = [];
    tabs.forEach((tb, idx) => {
      const r: Rect = { x: mx + 10 + idx * (tabW + 4), y: tabY, width: tabW, height: 24 };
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
      const list = ACHIEVEMENTS.filter((a) => a.branch === this.activeModalTab);
      const itemH = Math.floor((bodyH - (list.length - 1) * 4) / list.length);
      list.forEach((ach, idx) => {
        const iy = bodyTop + idx * (itemH + 4);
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
          ctx.fillText(`${unlocked ? '已解' : '解锁'}:${DROPPER_BY_ID[ach.unlockDropperId].shortName}`, r.x + r.width - 7, r.y + 15);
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
    const mh = 324;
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
    ctx.fillText(`历时 ${st.year} 年 · 连锁 ${st.stats.combosTriggered}次 · 移液 ${st.stats.crossDishTransfers}次`, w / 2, my + 162);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`标本 ${st.endingsSeen.length}/10 · 成就 ${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}`, w / 2, my + 184);
    ctx.fillStyle = '#4ade80';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('✓ 成就、滴管、已探地图与标本均已永久保存', w / 2, my + 208);

    const btnW = Math.floor((mw - 34) / 2);
    const btn1: Rect = { x: mx + 12, y: my + 240, width: btnW, height: 44 };
    const btn2: Rect = { x: mx + 22 + btnW, y: my + 240, width: btnW, height: 44 };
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

  private drawWrappedText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lineH: number, maxLines: number): void {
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

  private drawWrappedTextLeft(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines: number): void {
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
