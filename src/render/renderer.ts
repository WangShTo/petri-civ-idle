import {
  ACHIEVEMENTS,
  DROPPERS,
  DROPPER_BY_ID,
  ERAS,
  LAB_UPGRADES,
  LAW_BY_ID,
  MAPS,
  MAP_BY_ID,
  META_UPGRADES,
  SEASON_BY_ID,
  TECH_STAGE_NAMES,
} from '../core/config';
import { ENDING_LIST, ENDINGS } from '../core/dialogue';
import { getRelation, seasonIcon } from '../core/ecosystem';
import type { GameEngine } from '../core/engine';
import { WORLD_RADIUS } from '../core/terrain';
import type {
  AchievementBranch,
  DropperId,
  FactionId,
  LabUpgradeId,
  LawId,
  MapId,
  MetaUpgradeId,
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
  chronicleBarBtn: Rect;
  eventBannerBtn: Rect;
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
  upgradeTabs: Array<{ tab: 'run' | 'meta'; rect: Rect }>;
  upgradeCards: Array<{ id: LabUpgradeId; rect: Rect }>;
  metaUpgradeCards: Array<{ id: MetaUpgradeId; rect: Rect }>;
  mapCloseBtn: Rect;
  mapCards: Array<{ id: MapId; rect: Rect }>;
  mapRandomBtn: Rect;
  guideCloseBtn: Rect;
  guideReplayTutBtn: Rect;
  tutNextBtn: Rect;
  tutSkipBtn: Rect;
  restartBtn: Rect;
  endingSwitchMapBtn: Rect;
  endingMetaLabBtn: Rect;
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
  { title: '🔥⚒ 烈焰助锻跃迁', formula: '在铁炉/篝火旁施放 [烈焰] → 炉温猛涨加速跨入铁器/蒸汽！', color: '#f97316' },
  { title: '❄🔥 冰火激荡奇观', formula: '高温时放[寒霜] 或 空手把[雪民]拖进火山区 → 凝晶降温 +◈+★', color: '#38bdf8' },
  { title: '👑 英雄孤胆使者', formula: '空手把带金冠的[传奇英雄]拖进敌族领地 → 触发劝和/斩将剧情！', color: '#fde047' },
  { title: '🤖 天降神机启蒙', formula: '空手把[机械义体]拖去石器原始部落 → 拆解逆向直升蒸汽机械！', color: '#22d3ee' },
  { title: '🍄 孢子异端讨伐', formula: '空手把[孢子异种]拖进凡人农田 → 铺菌毯或逼出诸族合剿同盟！', color: '#c084fc' },
  { title: '👻 幽冥夜袭惊魂', formula: '空手把[亡灵]拖进敌军营地 → 吓溃敌方士气并触发招魂分支！', color: '#67e8f9' },
  { title: '🌋🌊 地震海啸改地形', formula: '[震浪]滴陆地→裂峡谷震出黄金/石油；滴海面→海啸淹没滩涂！', color: '#fb7185' },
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
    chronicleBarBtn: { ...EMPTY_RECT },
    eventBannerBtn: { ...EMPTY_RECT },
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
    upgradeTabs: [],
    upgradeCards: [],
    metaUpgradeCards: [],
    mapCloseBtn: { ...EMPTY_RECT },
    mapCards: [],
    mapRandomBtn: { ...EMPTY_RECT },
    guideCloseBtn: { ...EMPTY_RECT },
    guideReplayTutBtn: { ...EMPTY_RECT },
    tutNextBtn: { ...EMPTY_RECT },
    tutSkipBtn: { ...EMPTY_RECT },
    restartBtn: { ...EMPTY_RECT },
    endingSwitchMapBtn: { ...EMPTY_RECT },
    endingMetaLabBtn: { ...EMPTY_RECT },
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
      } else if (hitRect(this.zones.endingMetaLabBtn, x, y)) {
        this.engine.resetGame(true);
        this.engine.toggleUpgradeModal(true, 'meta');
      }
      return true;
    }

    if (st.tutorialStep > 0) {
      if (hitRect(this.zones.tutSkipBtn, x, y)) {
        this.engine.skipTutorial();
        return true;
      }
      if (hitRect(this.zones.tutNextBtn, x, y)) {
        this.engine.advanceTutorial();
        return true;
      }
      // Steps 1-3 are hands-on interactive: let taps pass through to dock & world!
      if (st.tutorialStep >= 4) {
        return true;
      }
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
      for (const ut of this.zones.upgradeTabs) {
        if (hitRect(ut.rect, x, y)) {
          this.engine.setUpgradeModalTab(ut.tab);
          return true;
        }
      }
      if (st.upgradeModalTab === 'run') {
        for (const uc of this.zones.upgradeCards) {
          if (hitRect(uc.rect, x, y)) {
            this.engine.buyLabUpgrade(uc.id);
            return true;
          }
        }
      } else {
        for (const mc of this.zones.metaUpgradeCards) {
          if (hitRect(mc.rect, x, y)) {
            this.engine.buyMetaUpgrade(mc.id);
            return true;
          }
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
      if (st.envDetailExpanded) st.chronicleExpanded = false;
      this.engine.sfx.playTap();
      return true;
    }
    if (hitRect(this.zones.chronicleBarBtn, x, y)) {
      this.engine.toggleChronicleExpanded();
      return true;
    }
    if (st.pendingEventBanner && hitRect(this.zones.eventBannerBtn, x, y)) {
      this.engine.openPendingEvent();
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

    // Clicking anywhere else closes expanded cards
    if (st.envDetailExpanded) st.envDetailExpanded = false;
    if (st.chronicleExpanded) st.chronicleExpanded = false;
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
    const objBarH = 38;
    const toastY = objBarY + objBarH + 4;
    const bottomDockH = 132 + safe.bottom;
    const bottomDockY = height - bottomDockH;

    const playTop = toastY + 8;
    const playBottom = bottomDockY - 6;
    const availH = Math.max(170, playBottom - playTop);
    const dishR = Math.floor(Math.min(width * 0.468, availH * 0.492));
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
    this.drawObjectiveBar(ctx, width, objBarY, objBarH);
    this.drawBottomZone(ctx, width, height, bottomDockY, safe.bottom);

    if (st.pendingEventBanner && !st.activeEvent && st.phase !== 'ending') {
      this.drawPendingEventBanner(ctx, width, toastY);
    } else {
      this.zones.eventBannerBtn = { ...EMPTY_RECT };
    }

    if (st.envDetailExpanded) {
      this.drawClimateDetailCard(ctx, width, dishBarY + 26);
    }
    if (st.chronicleExpanded) {
      this.drawChronicleDrawer(ctx, width, objBarY + objBarH + 2);
    }

    if (rebel) {
      this.drawRebellionEntities(ctx, width, bottomDockY);
    }
    this.drawEraserTrail(ctx);

    this.drawScreenSpacePopups(ctx);
    this.drawMcToasts(ctx, width, st.pendingEventBanner ? toastY + 32 : toastY);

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
    ctx.fillText('圣坛', upgradeRect.x + 15, upgradeRect.y + 34);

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
      ? `天穹 ${Math.round(st.dishIntegrity)}% · 破壁大考`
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
      const alert = !active && (slot.activeEvent !== null || slot.pendingEventBanner !== null || slot.rebellion.active || slot.famineActive || slot.plagueActive || slot.fires.length > 0);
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
      ctx.fillText(free ? '+免费新世' : `+新世${cost}★`, r.x + addW / 2, r.y + 13);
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
    ctx.fillText(`分裂 ${Math.round(st.schism)}%  ·  民怨 ${Math.round(st.unrest)}%  ·  人口 ${st.citizens.length}/${this.engine.maxCitizensCap()}`, cx + 10, y + 53);

    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = sCfg.color;
    ctx.fillText(`当前季节：${sCfg.icon}${sCfg.name}（${sCfg.desc}）· 天气:${wInfo.name}`, cx + 10, y + 71, cw - 18);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`提示：点上方世界标签可换地图；人口超承载力将触发土地战争或暴乱`, cx + 10, y + 89, cw - 18);
  }

  /**
   * 2-Line Live Stage & Chronicle Strip right above the dish!
   * Line 1: Stage + Year/Season + Concrete Short Goal + Food Reserve
   * Line 2: Plain-language live 1-sentence bulletin (click to expand Chronicle & Route!)
   */
  private drawObjectiveBar(ctx: CanvasRenderingContext2D, w: number, y: number, h = 38): void {
    const st = this.engine.state;
    const combo = st.comboBanner;
    const isRebel = st.rebellion.active;
    const isExtinctWarn = st.extinctionTimer > 0;
    const isCrisis = isExtinctWarn || st.famineActive || st.plagueActive || st.fires.length > 0 || st.riotActive || Boolean(st.activeWar);

    const bg = isExtinctWarn
      ? '#450a0a'
      : combo
        ? '#241a0d'
        : isRebel
          ? '#330c18'
          : isCrisis
            ? '#231315'
            : 'rgba(15,23,42,0.92)';
    const border = isExtinctWarn
      ? Math.floor(this.animTime * 8) % 2 === 0
        ? '#f43f5e'
        : '#fde047'
      : combo
        ? combo.color
        : isRebel
          ? '#fb7185'
          : isCrisis
            ? '#f97316'
            : '#2c3d58';

    const r: Rect = { x: 6, y, width: w - 12, height: h };
    this.zones.chronicleBarBtn = r;
    this.drawPixelBox(ctx, r, bg, border);

    // Line 1: Stage + Goal + Granary
    ctx.textAlign = 'left';
    ctx.font = 'bold 9.5px system-ui, sans-serif';
    ctx.fillStyle = isRebel ? '#fecdd3' : '#bae6fd';
    ctx.fillText(this.engine.getStageObjectiveLine(), r.x + 8, r.y + 14, r.width - 42);

    ctx.textAlign = 'right';
    ctx.font = 'bold 8.5px system-ui, sans-serif';
    ctx.fillStyle = st.chronicleExpanded ? '#fde047' : '#94a3b8';
    ctx.fillText(st.chronicleExpanded ? '史记▴' : '史记▾', r.x + r.width - 6, r.y + 14);

    // Line 2: Live 1-Sentence Situation OR Juicy Combo Flash
    ctx.textAlign = 'left';
    ctx.font = combo || isCrisis ? 'bold 9.5px system-ui, sans-serif' : '9.5px system-ui, sans-serif';
    ctx.fillStyle = isExtinctWarn
      ? '#fef08a'
      : combo
        ? combo.color
        : isCrisis
          ? '#fdba74'
          : '#cbd5e1';
    const line2 = combo ? `⚡ 连锁反应：${combo.text}` : st.liveStatusLine;
    ctx.fillText(line2, r.x + 8, r.y + 30, r.width - 14);
  }

  /**
   * Non-Intrusive Clickable Event Alert Strip (replaces jarring auto-popups!)
   */
  private drawPendingEventBanner(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const b = this.engine.state.pendingEventBanner;
    if (!b) return;
    const pulse = Math.floor(this.animTime * 4) % 2 === 0;
    const r: Rect = { x: 10, y, width: w - 20, height: 28 };
    this.zones.eventBannerBtn = r;

    this.drawPixelBox(
      ctx,
      r,
      b.urgent ? '#38121b' : '#182438',
      b.urgent ? (pulse ? '#fb7185' : '#f97316') : pulse ? '#fde047' : '#38bdf8',
    );

    // Thin real-time countdown bar along bottom of strip
    const ratio = Math.max(0, Math.min(1, b.timeLeft / b.maxTime));
    ctx.fillStyle = b.urgent ? '#fb7185' : '#38bdf8';
    ctx.fillRect(r.x + 2, r.y + r.height - 3, Math.round((r.width - 4) * ratio), 2);

    ctx.textAlign = 'left';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = b.urgent ? '#fecdd3' : '#fef08a';
    ctx.fillText(`${b.urgent ? '🚨' : '📩'} ${b.title}`, r.x + 8, r.y + 17, r.width - 98);

    ctx.textAlign = 'right';
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`点此裁决(${Math.ceil(b.timeLeft)}s)`, r.x + r.width - 8, r.y + 17);
    ctx.textAlign = 'left';
  }

  /**
   * Expandable Chronicle, Short-Term Era Goals & Mid-Term Civilization Route Drawer!
   */
  private drawChronicleDrawer(ctx: CanvasRenderingContext2D, w: number, y: number): void {
    const st = this.engine.state;
    const route = this.engine.getCivRouteActive();
    const mw = Math.min(w - 16, 356);
    const mx = Math.floor((w - mw) / 2);
    const logs = st.chronicleLog.slice(0, 6);
    const mh = 110 + logs.length * 17;

    this.drawPixelBox(ctx, { x: mx, y, width: mw, height: mh }, 'rgba(11,16,28,0.97)', '#38bdf8');

    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = route.color;
    ctx.fillText(`🧭 当前演化路线：${route.routeName} · ${route.detail}`, mx + 10, y + 18, mw - 20);

    // 2 Short-Term Era Goals
    let gy = y + 34;
    for (const g of st.eraGoals) {
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = g.done ? '#4ade80' : '#e2e8f0';
      ctx.fillText(
        `${g.done ? '✓' : '○'} ${g.label} (${g.current}/${g.target})  [奖 +${g.rewardFaith}★]`,
        mx + 10,
        gy,
        mw - 20,
      );
      gy += 15;
    }

    // Per-faction food, tech stage & population summary
    const mapCfg = MAP_BY_ID[st.mapId];
    const facLine = mapCfg.factions
      .map((f) => {
        const alive = st.factionAlive[f.id];
        const pop = st.citizens.filter((c) => c.faction === f.id).length;
        const food = Math.round(st.factionFood[f.id] || 0);
        const tech = TECH_STAGE_NAMES[st.factionTech[f.id] ?? 0].slice(0, 2);
        return alive ? `${f.name}(${tech}):${pop}人/${food}粮` : `${f.name}:灭`;
      })
      .join(' · ');
    ctx.font = '9px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(facLine, mx + 10, gy + 4, mw - 20);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mx + 8, gy + 11, mw - 16, 1);

    let ly = gy + 24;
    ctx.font = 'bold 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('📜 文明编年史（最新动态）', mx + 10, ly);
    ly += 15;

    for (const entry of logs) {
      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle =
        entry.tone === 'danger' ? '#fda4af' : entry.tone === 'warn' ? '#fdba74' : entry.tone === 'good' ? '#86efac' : '#cbd5e1';
      ctx.fillText(`第${entry.year}年${seasonIcon(entry.season)} ${entry.text}`, mx + 10, ly, mw - 20);
      ly += 17;
    }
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

    const sprScale = Math.max(1.25, Math.min(2.05, scale * 0.94));
    for (const tr of this.engine.terrain.trees) {
      const pt = this.engine.worldToScreen(tr.x, tr.y);
      const sprite = EXTRA_SPRITES[tr.kind] ?? EXTRA_SPRITES.pine;
      drawSprite(ctx, `dec_${tr.kind}`, sprite, pt.sx, pt.sy, sprScale * 0.82, true);
    }

    // Glowing Blue-Gold Diplomatic Alliance Lines between Allied Capitals!
    const actFacs = this.engine.terrain.activeFactions;
    for (let i = 0; i < actFacs.length; i++) {
      for (let j = i + 1; j < actFacs.length; j++) {
        const a = actFacs[i];
        const b = actFacs[j];
        if (!st.factionAlive[a] || !st.factionAlive[b]) continue;
        const rel = getRelation(this.engine.activeDish(), a, b);
        if (rel === 'allied' || rel === 'war') {
          const p1 = this.engine.worldToScreen(this.engine.terrain.factionCenters[a].x, this.engine.terrain.factionCenters[a].y);
          const p2 = this.engine.worldToScreen(this.engine.terrain.factionCenters[b].x, this.engine.terrain.factionCenters[b].y);
          ctx.save();
          ctx.setLineDash(rel === 'allied' ? [6, 4] : [3, 3]);
          ctx.lineDashOffset = -t * (rel === 'allied' ? 12 : 20);
          ctx.strokeStyle = rel === 'allied' ? 'rgba(56,189,248,0.68)' : 'rgba(239,68,68,0.65)';
          ctx.lineWidth = rel === 'allied' ? 2 : 1.8;
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.stroke();
          ctx.setLineDash([]);
          const mx = (p1.sx + p2.sx) / 2;
          const my = (p1.sy + p2.sy) / 2;
          ctx.font = '10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(rel === 'allied' ? '🕊' : '⚔', mx, my + 3);
          ctx.restore();
        }
      }
    }

    // Famine Dry Cracked Earth Tint over Starving Territories!
    for (const fac of actFacs) {
      if (st.factionAlive[fac] && (st.factionFood[fac] ?? 0) <= 6) {
        const cPt = this.engine.worldToScreen(this.engine.terrain.factionCenters[fac].x, this.engine.terrain.factionCenters[fac].y);
        const fg = ctx.createRadialGradient(cPt.sx, cPt.sy, 4, cPt.sx, cPt.sy, 46);
        fg.addColorStop(0, 'rgba(180,83,9,0.34)');
        fg.addColorStop(1, 'rgba(180,83,9,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(cPt.sx, cPt.sy, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,53,15,0.58)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cPt.sx - 16, cPt.sy - 6);
        ctx.lineTo(cPt.sx - 4, cPt.sy + 2);
        ctx.lineTo(cPt.sx + 12, cPt.sy - 4);
        ctx.moveTo(cPt.sx - 4, cPt.sy + 2);
        ctx.lineTo(cPt.sx + 2, cPt.sy + 14);
        ctx.stroke();
      }
    }

    // Toxic Green Ground Miasma Pools under Plague Clusters!
    for (const c of st.citizens) {
      if (c.infected > 0) {
        const pt = this.engine.worldToScreen(c.x, c.y);
        const mg = ctx.createRadialGradient(pt.sx, pt.sy, 2, pt.sx, pt.sy, 22 + Math.sin(t * 5 + c.x) * 3);
        mg.addColorStop(0, 'rgba(132,204,22,0.32)');
        mg.addColorStop(1, 'rgba(132,204,22,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Surgical Eraser Active Quarantine / Firebreak Clean Zones!
    for (const z of st.cleanZones) {
      const pt = this.engine.worldToScreen(z.x, z.y);
      const zr = z.radius * scale;
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, z.life / 3);
      ctx.strokeStyle = '#f472b6';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, zr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(244,114,182,0.1)';
      ctx.fill();
      ctx.restore();
    }

    for (const boat of st.boats) {
      const pt = this.engine.worldToScreen(boat.x, boat.y);
      const by = pt.sy + Math.sin(t * 4) * 1.5;
      drawSprite(ctx, 'boat', EXTRA_SPRITES.boat, pt.sx, by, sprScale * 0.9, true);
      if (boat.kind === 'war') {
        // Crimson war pennant on raiding vessels!
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(pt.sx - 1), Math.round(by - 12), 6, 3);
      }
    }

    // Flood lowland shimmer when floodTimer > 0
    if (st.floodTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(56,189,248,0.16)';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(186,230,253,0.45)';
      for (let i = 0; i < 14; i++) {
        const wx = cx - r + ((i * 47 + t * 24) % (r * 2));
        const wy = cy - r + ((i * 59) % (r * 2));
        ctx.fillRect(Math.round(wx), Math.round(wy), 8, 2);
      }
      ctx.restore();
    }

    for (const b of st.buildings) {
      const pt = this.engine.worldToScreen(b.x, b.y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pt.sx - 8, pt.sy + 5, 16, 3);
      ctx.save();
      if (b.type === 'farm' && (st.factionFood[b.faction] ?? 20) <= 6) {
        ctx.filter = 'sepia(0.85) brightness(0.75)';
      }
      drawSprite(ctx, `bld_${b.type}`, BUILDING_SPRITES[b.type], pt.sx, pt.sy, sprScale, true);
      ctx.restore();

      // Flickering Mourning Candles around Tombstones!
      if (b.type === 'tomb') {
        const flick = Math.sin(t * 14 + b.x) > 0 ? 1 : 0;
        const cg = ctx.createRadialGradient(pt.sx, pt.sy + 2, 1, pt.sx, pt.sy + 2, st.mourningTimer > 0 ? 18 : 11);
        cg.addColorStop(0, st.mourningTimer > 0 ? 'rgba(254,249,195,0.65)' : 'rgba(254,240,138,0.28)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy + 2, st.mourningTimer > 0 ? 18 : 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(Math.round(pt.sx - 6), Math.round(pt.sy + 2 - flick), 2, 3);
        ctx.fillRect(Math.round(pt.sx + 5), Math.round(pt.sy + 2 + flick), 2, 3);
        if (b.label) {
          ctx.font = 'bold 7.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          ctx.fillText(b.label, pt.sx, pt.sy - 8);
          ctx.textAlign = 'left';
        }
      }

      // Burning Smoke & Flames on War-Damaged Buildings!
      if (b.hp < b.maxHp * 0.85) {
        const flick = Math.sin(t * 16 + b.x) * 2;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(pt.sx - 3), Math.round(pt.sy - 7), 6, 5);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(pt.sx - 1), Math.round(pt.sy - 9 + flick * 0.4), 3, 4);
        ctx.fillStyle = 'rgba(71,85,105,0.68)';
        ctx.fillRect(Math.round(pt.sx - 2), Math.round(pt.sy - 14 - ((t * 10) % 6)), 4, 4);
        // Building mini HP bar
        ctx.fillStyle = '#090c12';
        ctx.fillRect(Math.round(pt.sx - 8), Math.round(pt.sy + 8), 16, 2.5);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(Math.round(pt.sx - 8), Math.round(pt.sy + 8), Math.max(1, Math.round((b.hp / b.maxHp) * 16)), 2.5);
      }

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

    // Real Spreading Wildfires inside the dish!
    for (const fire of st.fires) {
      const pt = this.engine.worldToScreen(fire.x, fire.y);
      const flick = Math.sin(t * 14 + fire.x) * 2.5;
      const fg = ctx.createRadialGradient(pt.sx, pt.sy, 2, pt.sx, pt.sy, 18 + flick);
      fg.addColorStop(0, 'rgba(251,146,60,0.62)');
      fg.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, 18 + flick, 0, Math.PI * 2);
      ctx.fill();
      // Pixel flame core
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(Math.round(pt.sx - 4), Math.round(pt.sy - 4), 8, 7);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(Math.round(pt.sx - 3), Math.round(pt.sy - 7 - Math.abs(flick) * 0.5), 6, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(pt.sx - 1), Math.round(pt.sy - 5), 3, 4);
    }

    // Citizens with visible behavior tools, plague halos, hunger cues, HP bars & Legend crowns!
    for (const c of st.citizens) {
      const pt = this.engine.worldToScreen(c.x, c.y);
      const bob =
        c.mutation === 'ghost'
          ? Math.sin(t * 4 + c.stepPhase) * 3.2
          : c.state === 'celebrate'
            ? -Math.abs(Math.sin(t * 10 + c.stepPhase)) * 5.5
            : c.state === 'walk' || c.state === 'forage' || c.state === 'fight' || c.state === 'flee' || c.state === 'riot'
              ? (Math.floor(c.stepPhase) % 2) * -2
              : 0;
      const lift = c.heldByGod ? -10 : 0;
      const sy = pt.sy + bob + lift;

      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pt.sx - 4, pt.sy + 6, 8, 2);

      // Toxic green pulsing contagion aura / Legendary aura / Species distinction!
      if (c.infected > 0) {
        const pg = ctx.createRadialGradient(pt.sx, sy, 2, pt.sx, sy, 13 + Math.sin(t * 8) * 2);
        pg.addColorStop(0, 'rgba(163,230,53,0.58)');
        pg.addColorStop(1, 'rgba(163,230,53,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(pt.sx, sy, 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (c.legendName) {
        const lg = ctx.createRadialGradient(pt.sx, sy, 2, pt.sx, sy, 16);
        lg.addColorStop(0, 'rgba(253,224,71,0.58)');
        lg.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(pt.sx, sy, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (c.mutation === 'mutant') {
        const mg = ctx.createRadialGradient(pt.sx, sy, 2, pt.sx, sy, 11);
        mg.addColorStop(0, 'rgba(192,132,252,0.42)');
        mg.addColorStop(1, 'rgba(192,132,252,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(pt.sx, sy, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      if (c.mutation === 'ghost') ctx.globalAlpha = 0.72 + Math.sin(t * 6 + c.stepPhase) * 0.14;
      else if (c.hunger >= 75) ctx.globalAlpha = 0.68;
      const sizeBoost = c.mutation === 'mutant' || c.legendName ? 1.12 : 0.94;
      drawSprite(ctx, `cit_${c.mutation}`, CITIZEN_SPRITES[c.mutation], pt.sx, sy, sprScale * sizeBoost, true);
      ctx.restore();

      // Prominent War Banners, Rebel Flags, Mourning Candles, Rifles, Spears & Tools!
      if (c.carry === 'banner' || (c.role === 'rebel' && c.state === 'riot')) {
        const wave = Math.sin(t * 10 + c.x) * 1.5;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(Math.round(pt.sx + 5), Math.round(sy - 16), 2, 19);
        const flagCol = c.role === 'rebel' ? '#18181b' : factionColor(c.faction);
        ctx.fillStyle = flagCol;
        ctx.fillRect(Math.round(pt.sx + 7), Math.round(sy - 16 + wave * 0.4), 9, 6);
        if (c.role === 'rebel') {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(Math.round(pt.sx + 9), Math.round(sy - 15 + wave * 0.4), 5, 3);
        } else {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(Math.round(pt.sx + 9), Math.round(sy - 14 + wave * 0.4), 4, 2);
        }
      } else if (c.carry === 'candle' || c.state === 'mourn') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 3), 2, 5);
        ctx.fillStyle = Math.floor(t * 12) % 2 === 0 ? '#fef08a' : '#fb923c';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 6), 2, 3);
      } else if (c.carry === 'rifle') {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 2), 7, 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(Math.round(pt.sx + 10), Math.round(sy - 2), 2, 2);
      } else if (c.state === 'fight' || c.carry === 'spear') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(Math.round(pt.sx + 5), Math.round(sy - 8), 2, 12);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(pt.sx + 5), Math.round(sy - 10), 2, 2);
      } else if (c.state === 'riot' || c.carry === 'torch') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(Math.round(pt.sx + 5), Math.round(sy - 7), 2, 9);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 10), 4, 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(pt.sx + 5), Math.round(sy - 9), 2, 2);
      } else if (c.state === 'forage' || c.carry === 'grain') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 3), 3, 5);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy + 1), 3, 2);
      } else if (c.state === 'build' || c.carry === 'wood') {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 4), 4, 3);
      } else if (c.state === 'trade' || c.carry === 'crate') {
        ctx.fillStyle = '#2dd4bf';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 2), 4, 4);
      } else if (c.state === 'pray') {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(pt.sx - 1), Math.round(sy - 13), 2, 2);
      } else if (c.state === 'flee') {
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(sy - 11), 2, 4);
      }

      // Golden Crown for Legendary Heroes OR Faction Pip / Status Badge
      if (c.legendName) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(Math.round(pt.sx - 3), Math.round(sy - 12), 7, 3);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(Math.round(pt.sx - 3), Math.round(sy - 14), 2, 2);
        ctx.fillRect(Math.round(pt.sx), Math.round(sy - 14), 1, 2);
        ctx.fillRect(Math.round(pt.sx + 2), Math.round(sy - 14), 2, 2);
      } else if (c.infected > 0) {
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(Math.round(pt.sx - 2), Math.round(sy - 11), 4, 3);
      } else if (c.hunger >= 72 && Math.floor(t * 5) % 2 === 0) {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(Math.round(pt.sx - 2), Math.round(sy - 11), 4, 3);
      } else {
        ctx.fillStyle = factionColor(c.faction);
        ctx.fillRect(Math.round(pt.sx - 1), Math.round(sy - 10), 3, 2);
      }

      // Wounded mini HP bar
      if (c.hp < c.maxHp * 0.85) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(Math.round(pt.sx - 5), Math.round(sy + 7), 10, 2);
        ctx.fillStyle = c.infected > 0 ? '#a3e635' : '#fb7185';
        ctx.fillRect(Math.round(pt.sx - 5), Math.round(sy + 7), Math.max(1, Math.round((c.hp / c.maxHp) * 10)), 2);
      }
    }

    // Crisp territory labels reflecting LIVE Conquest & Extinction status!
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const fac of mapCfg.factions) {
      const center = this.engine.terrain.factionCenters[fac.id];
      if (!center) continue;
      const ownerId = st.factionTerritory[fac.id] ?? fac.id;
      const ownerAlive = st.factionAlive[ownerId];
      const ownerInfo = mapCfg.factions.find((f) => f.id === ownerId) ?? fac;
      const atWar = st.activeWar && (st.activeWar.attacker === ownerId || st.activeWar.defender === ownerId);
      const starving = ownerAlive && (st.factionFood[ownerId] ?? 0) <= 5;
      const label = !ownerAlive
        ? `${fac.name}(灭)`
        : st.rebelFaction === ownerId
          ? `🏴叛军·${ownerInfo.name}`
          : st.unifiedBy === ownerId && ownerId === fac.id
            ? `👑帝国·${ownerInfo.name}`
            : ownerId !== fac.id
              ? `🚩${ownerInfo.name}`
              : `${atWar ? '⚔' : starving ? '🌾' : ''}${ownerInfo.name}`;
      const pt = this.engine.worldToScreen(center.x, center.y - 20);
      const tw = Math.max(44, ctx.measureText(label).width + 8);
      ctx.fillStyle = 'rgba(8,12,22,0.72)';
      ctx.fillRect(pt.sx - tw / 2, pt.sy - 9, tw, 12);
      ctx.fillStyle = !ownerAlive ? '#64748b' : st.rebelFaction === ownerId ? '#fb7185' : starving ? '#fb923c' : ownerInfo.color;
      ctx.fillText(label, pt.sx, pt.sy);
    }
    ctx.textAlign = 'left';

    // Crisp War Slash Arcs!
    for (const sl of st.slashes) {
      const pt = this.engine.worldToScreen(sl.x, sl.y);
      const alpha = Math.max(0, sl.life / sl.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, 9 + (1 - alpha) * 4, sl.angle - 0.9, sl.angle + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Parabolic Arrows, Cannon Shots & Laser Beams!
    for (const prj of st.projectiles) {
      const p1 = this.engine.worldToScreen(prj.fromX, prj.fromY);
      const p2 = this.engine.worldToScreen(prj.toX, prj.toY);
      const px = p1.sx + (p2.sx - p1.sx) * prj.progress;
      const py = p1.sy + (p2.sy - p1.sy) * prj.progress;
      if (prj.kind === 'laser') {
        ctx.save();
        ctx.strokeStyle = prj.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
        ctx.restore();
      } else {
        const arcH = Math.sin(prj.progress * Math.PI) * 15;
        ctx.fillStyle = prj.color;
        ctx.fillRect(Math.round(px - 2), Math.round(py - arcH - 2), prj.kind === 'cannon' ? 4 : 3, prj.kind === 'cannon' ? 4 : 2);
      }
    }

    // Sweeping Tsunami Tidal Waves!
    for (const wave of st.tsunamis) {
      const cxW = wave.originX + wave.dirX * wave.pos;
      const cyW = wave.originY + wave.dirY * wave.pos;
      const sc = this.engine.worldToScreen(cxW, cyW);
      const ang = Math.atan2(wave.dirY, wave.dirX);
      const lenPx = wave.width * scale;
      ctx.save();
      ctx.translate(sc.sx, sc.sy);
      ctx.rotate(ang + Math.PI / 2);
      const wg = ctx.createLinearGradient(0, -14, 0, 12);
      wg.addColorStop(0, 'rgba(14,165,233,0)');
      wg.addColorStop(0.55, 'rgba(56,189,248,0.82)');
      wg.addColorStop(0.85, 'rgba(224,242,254,0.96)');
      wg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(-lenPx / 2, -14, lenPx, 26);
      ctx.fillStyle = '#ffffff';
      for (let fx = -lenPx / 2; fx < lenPx / 2; fx += 7) {
        ctx.fillRect(Math.round(fx), Math.round(2 + Math.sin(t * 16 + fx) * 2), 4, 3);
      }
      ctx.restore();
    }

    // Contextual Law Edict God-Beam Descending Across the World!
    if (st.decreeBeam) {
      const ratio = st.decreeBeam.timer / st.decreeBeam.maxTimer;
      const sweepX = cx - r + (1 - ratio) * r * 2;
      ctx.save();
      ctx.globalAlpha = Math.sin(ratio * Math.PI) * 0.65;
      const bg = ctx.createLinearGradient(sweepX - 26, cy - r, sweepX + 26, cy - r);
      bg.addColorStop(0, 'rgba(255,255,255,0)');
      bg.addColorStop(0.5, st.decreeBeam.color);
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(sweepX - 26, cy - r, 52, r * 2);
      ctx.globalAlpha = Math.min(1, ratio * 2);
      ctx.fillStyle = 'rgba(8,12,22,0.86)';
      ctx.fillRect(cx - 108, cy - 16, 216, 26);
      ctx.strokeStyle = st.decreeBeam.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 108, cy - 16, 216, 26);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = st.decreeBeam.color;
      ctx.textAlign = 'center';
      ctx.fillText(st.decreeBeam.title, cx, cy + 2);
      ctx.restore();
      ctx.textAlign = 'left';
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

    if (this.engine.pointer.down && st.selectedDropper !== 'eraser') {
      const aim = this.engine.worldToScreen(this.engine.pointer.worldX, this.engine.pointer.worldY);
      if (!st.selectedDropper && !this.engine.pointer.heldCitizenId) {
        const spotR = 38 * (1 + st.labUpgrades.lens * 0.18);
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
      : '✋ 空手：点吸光球 / 拖英雄或物种跨区触发联动 / 点秘宝';
    ctx.fillText(modeStr, 11, row1Y + 15, pillW - 14);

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
      (d, idx) => Math.floor(idx / 6) !== st.dockPage && this.engine.isDropperUnlocked(d.id),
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
    ctx.fillText(`神力 ${st.dockPage + 1}/3 ▸`, pageRect.x + pageW / 2, pageRect.y + 13);
    ctx.textAlign = 'left';

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = st.rebellion.active ? '#fda4af' : '#94a3b8';
    ctx.fillText(st.chronicle, 8, row2Y + 11, w - pageW - 18);

    // 6 Thumb-Friendly Divine Tool Slots across 3 Pages (18 Tools Total)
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

      const unlocked = this.engine.isDropperUnlocked(cfg.id);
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
      const border = tilted
        ? '#fb7185'
        : selected
          ? '#38bdf8'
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
        ctx.fillText(cfg.unlockAchId ? '成就解' : `时代${(cfg.unlockEra ?? 1) + 1}`, r.x + r.width / 2, r.y + 49);
      } else {
        drawSprite(ctx, `drp_${cfg.id}`, DROPPER_SPRITES[cfg.id], r.x + r.width / 2, r.y + 19, 2.0, true);
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(cfg.shortName, r.x + r.width / 2, r.y + 41);
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.fillStyle = affordable ? '#fde047' : '#f87171';
        ctx.fillText(`${liveCost}★`, r.x + r.width / 2, r.y + 54);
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
    _topHudY: number,
    dishBarY: number,
    bottomDockY: number,
  ): void {
    const st = this.engine.state;
    const step = st.tutorialStep;
    const pulse = Math.sin(this.animTime * 7) * 0.5 + 0.5;
    const interactive = step <= 3;

    // Only dim full screen on Steps 4-5; Steps 1-3 are live hands-on so the player taps buttons & land!
    if (!interactive) {
      ctx.fillStyle = 'rgba(4,8,16,0.74)';
      ctx.fillRect(0, 0, w, h);
    }

    const slotW = Math.floor((w - 12 - 20) / 6);
    const slotY = bottomDockY + 60;
    let title = '';
    let body = '';
    let cardY = dishBarY + 68;
    let hi: Rect | null = null;

    if (step === 1) {
      const picked = st.selectedDropper === 'seed_life';
      title = '1/5 · 动手试一试：播撒生灵';
      body = picked
        ? '已选中【生灵】！现在点一下下方任意陆地，为部落播下第一批先民吧！'
        : '欢迎来到创世世界！先点下方第 1 格【🌱 生灵】，再点大陆播撒你的子民。';
      hi = picked ? null : { x: 4, y: slotY - 2, width: slotW + 4, height: 66 };
      if (picked) {
        const pt = this.engine.worldToScreen(
          this.engine.terrain.factionCenters.alpha.x,
          this.engine.terrain.factionCenters.alpha.y,
        );
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 18 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.fillRect(pt.sx - 64, pt.sy + 22, 128, 18);
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText('👆 点圆圈播撒生灵！', pt.sx, pt.sy + 35);
        ctx.textAlign = 'left';
      }
    } else if (step === 2) {
      const picked = st.selectedDropper === 'rain_grain';
      title = '2/5 · 动手试一试：降下甘霖';
      body = picked
        ? '已选中【甘霖】！点一下部落附近的陆地，立刻开垦良田、涨粮防饥荒！'
        : '做得好！人口多了会缺粮抢地——请点第 2 格【🌧 甘霖】，再点陆地滋养农田。';
      hi = picked ? null : { x: 4 + (slotW + 4), y: slotY - 2, width: slotW + 4, height: 66 };
      if (picked) {
        const pt = this.engine.worldToScreen(
          this.engine.terrain.factionCenters.alpha.x + 12,
          this.engine.terrain.factionCenters.alpha.y + 8,
        );
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 18 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.fillRect(pt.sx - 64, pt.sy + 22, 128, 18);
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillStyle = '#bae6fd';
        ctx.textAlign = 'center';
        ctx.fillText('👆 点圆圈降甘霖开田！', pt.sx, pt.sy + 35);
        ctx.textAlign = 'left';
      }
    } else if (step === 3) {
      title = '3/5 · 上帝之手：空手吸球与拖拽';
      body = '再点已选神力即可切回【✋ 空手】！现在点吸一颗闪亮光球，或按住把一名小人拖去邻族看看！';
      cardY = dishBarY + 68;
    } else if (step === 4) {
      hi = { x: 6, y: dishBarY + 24, width: w - 12, height: 40 };
      title = '4/5 · 看懂局势、外交与情境法则';
      body = '上方两行简报会实时播报战争、同盟、哀悼、饥荒与奇遇！弹出【诏令】时会按当前地图与危机量身定制，选中立见奇效！';
      cardY = dishBarY + 80;
    } else {
      hi = { x: 4, y: slotY - 2, width: w - 8, height: 66 };
      title = '5/5 · 物种联动、地形灾变与多结局';
      body = '切页还有【铸铁/号角/英雄/造陆/震浪(地震海啸改地形)】！把英雄/义体/孢子/雪民拖去不同地区会触发隐藏剧情；和战一统各有专属结局！';
      cardY = bottomDockY - 178;
    }

    if (hi) {
      ctx.strokeStyle = pulse > 0.5 ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(hi.x, hi.y, hi.width, hi.height);
    }

    const mw = Math.min(w - 20, 348);
    const mh = interactive ? 124 : 162;
    const mx = Math.floor((w - mw) / 2);
    const my = Math.max(82, Math.min(h - mh - 140, cardY));

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, 'rgba(15,23,42,0.95)', '#fde047');
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`✨ 创世引导 · ${title}`, mx + 12, my + 22, mw - 24);

    ctx.font = '10.5px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    this.drawWrappedTextLeft(ctx, body, mx + 12, my + 40, mw - 24, 15, interactive ? 3 : 4);

    const skipR: Rect = { x: mx + 12, y: my + mh - 36, width: 82, height: 30 };
    const nextR: Rect = { x: mx + mw - 148, y: my + mh - 36, width: 136, height: 30 };
    this.zones.tutSkipBtn = skipR;
    this.zones.tutNextBtn = nextR;

    this.drawPixelBox(ctx, skipR, '#1b2232', '#64748b');
    ctx.textAlign = 'center';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('跳过引导', skipR.x + skipR.width / 2, skipR.y + 19);

    this.drawPixelBox(ctx, nextR, step === 5 ? '#163a2a' : '#163554', step === 5 ? '#4ade80' : '#38bdf8');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      step <= 3 ? '我懂了，下一步 ▸' : step === 4 ? '下一步 ▸' : '领+30★开始创世！',
      nextR.x + nextR.width / 2,
      nextR.y + 19,
    );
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
    ctx.fillText('📖 上帝之手攻略 & 7大物种拖拽/神力联动', mx + 12, my + 24, mw - 54);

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
    ctx.fillText('• 文明会自然从【石器→铁器→蒸汽→机械】演进，挖黄金/石油可改写命运', mx + 12, my + 46, mw - 24);
    ctx.fillText('• 人口超载会引爆抢地大战；统一后若民怨过高将爆发黑红叛军裂土起义！', mx + 12, my + 62, mw - 24);
    ctx.fillText('• 点顶部 2 行简报看【编年史/同盟/路线】；结算赚 ✨ 遗珍点在[圣坛]永久强化', mx + 12, my + 78, mw - 24);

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
    ctx.fillText('🔄 重新体验 5 步手把手新手引导', w / 2, repR.y + 18);
    ctx.textAlign = 'left';
  }

  private drawEventModal(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const st = this.engine.state;
    const view = this.engine.getActiveEventView();
    if (!view) return;
    const choices = view.choices;
    const twist = view.mapTwist;
    const mapCfg = MAP_BY_ID[st.mapId];

    ctx.fillStyle = 'rgba(6,10,18,0.78)';
    ctx.fillRect(0, 0, w, h);

    const mw = Math.min(w - 18, 360);
    const choiceH = 48;
    const twistH = twist ? 36 : 0;
    const mh = 114 + twistH + choices.length * (choiceH + 7);
    const mx = Math.floor((w - mw) / 2);
    const my = Math.floor((h - mh) / 2);

    const isUrgent = Boolean(view.chainLabel?.includes('🚨'));
    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#141a28', isUrgent ? '#fb7185' : view.chainLabel ? '#38bdf8' : '#f59e0b');

    ctx.textAlign = 'center';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = isUrgent ? '#fda4af' : view.chainLabel ? '#7dd3fc' : '#fbbf24';
    ctx.fillText(view.chainLabel ? view.chainLabel : `🧪 ${mapCfg.name} · 局势请示`, w / 2, my + 20);

    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(view.title, w / 2, my + 41, mw - 24);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    this.drawWrappedText(ctx, view.desc, w / 2, my + 60, mw - 26, 15, 3);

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
    const mh = 248;
    const mx = Math.floor((w - mw) / 2);
    const my = bottomDockY - mh - 8;

    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, 'rgba(11,16,28,0.97)', '#fde047');
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('📜 情境文明诏令 · 按当前地图与局势量身拟定', w / 2, my + 20);

    const gap = 6;
    const cw = Math.floor((mw - 20 - gap * 2) / 3);
    const ch = 174;
    const cy = my + 30;

    this.zones.lawCards = [];
    choices.forEach((lawId, idx) => {
      const cfg = LAW_BY_ID[lawId];
      const r: Rect = { x: mx + 10 + idx * (cw + gap), y: cy, width: cw, height: ch };
      this.zones.lawCards.push({ id: lawId, rect: r });
      this.drawPixelBox(ctx, r, '#182133', cfg.color);

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(r.x + 4, r.y + 4, cw - 8, 14);
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(cfg.tag, r.x + cw / 2, r.y + 14, cw - 10);

      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillStyle = cfg.color;
      ctx.fillText(cfg.name, r.x + cw / 2, r.y + 32, cw - 8);

      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      this.drawWrappedText(ctx, cfg.desc, r.x + cw / 2, r.y + 47, cw - 12, 13, 4);

      // Immediate tangible dish feedback highlight!
      ctx.fillStyle = 'rgba(253,224,71,0.12)';
      ctx.fillRect(r.x + 5, r.y + 108, cw - 10, 58);
      ctx.font = 'bold 8.5px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText('⚡ 立刻生效', r.x + cw / 2, r.y + 120);
      ctx.font = '8.5px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      this.drawWrappedText(ctx, cfg.immediateEffect, r.x + cw / 2, r.y + 133, cw - 14, 12, 3);
    });

    const rerollCost = this.engine.getLawRerollCost();
    const canReroll = st.faith >= rerollCost;
    const rrW = 168;
    const rrRect: Rect = { x: Math.floor(w / 2 - rrW / 2), y: cy + ch + 8, width: rrW, height: 26 };
    this.zones.lawRerollBtn = rrRect;
    this.drawPixelBox(ctx, rrRect, canReroll ? '#1b293d' : '#141720', canReroll ? '#fde047' : '#475569');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = canReroll ? '#fde047' : '#64748b';
    ctx.fillText(`🎲 重拟一批诏令 (-${rerollCost}★)`, w / 2, rrRect.y + 17);
    ctx.textAlign = 'left';
  }

  private drawUpgradeModal(ctx: CanvasRenderingContext2D, w: number, h: number, topY: number): void {
    const st = this.engine.state;
    const isMeta = st.upgradeModalTab === 'meta';
    ctx.fillStyle = 'rgba(5,8,14,0.88)';
    ctx.fillRect(0, 0, w, h);

    const mx = 10;
    const my = topY + 10;
    const mw = w - 20;
    const mh = Math.min(h - my - 18, 560);
    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#151b26', isMeta ? '#c084fc' : '#4ade80');

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = isMeta ? '#e879f9' : '#4ade80';
    ctx.fillText(
      isMeta ? `✨ 永久创世遗珍 · ✨${fmtNum(st.labPoints)}` : `🏛 神迹圣坛加护 · ★${fmtNum(st.faith)}`,
      mx + 12,
      my + 24,
      mw - 58,
    );

    const closeRect: Rect = { x: mx + mw - 36, y: my + 8, width: 26, height: 24 };
    this.zones.upgradeCloseBtn = closeRect;
    this.drawPixelBox(ctx, closeRect, '#2d1a24', '#fb7185');
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#ffe4e6';
    ctx.textAlign = 'center';
    ctx.fillText('×', closeRect.x + 13, closeRect.y + 17);

    // 2 Tabs: In-Run ★ vs Permanent Meta 🧪
    const tabY = my + 34;
    const tabW = Math.floor((mw - 28) / 2);
    const runTabR: Rect = { x: mx + 10, y: tabY, width: tabW, height: 24 };
    const metaTabR: Rect = { x: mx + 18 + tabW, y: tabY, width: tabW, height: 24 };
    this.zones.upgradeTabs = [
      { tab: 'run', rect: runTabR },
      { tab: 'meta', rect: metaTabR },
    ];
    this.drawPixelBox(ctx, runTabR, !isMeta ? '#1c3027' : '#131722', !isMeta ? '#4ade80' : '#334155');
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = !isMeta ? '#86efac' : '#94a3b8';
    ctx.fillText(`本局圣坛 (★${fmtNum(st.faith)})`, runTabR.x + tabW / 2, runTabR.y + 16);

    this.drawPixelBox(ctx, metaTabR, isMeta ? '#2a1a3d' : '#131722', isMeta ? '#c084fc' : '#334155');
    ctx.fillStyle = isMeta ? '#e879f9' : '#94a3b8';
    ctx.fillText(`永久遗珍 (✨${fmtNum(st.labPoints)})`, metaTabR.x + tabW / 2, metaTabR.y + 16);
    ctx.textAlign = 'left';

    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      isMeta
        ? '跨局永久继承！跨越纪元、挺过灾劫或达成结局均会赐予 ✨ 遗珍点。'
        : '本局对所有世界生效；启蒙圣光可直接将 ★ 化为 ◈ 声望与科技演进。',
      mx + 12,
      tabY + 38,
      mw - 24,
    );

    const gridTop = tabY + 46;
    const footerH = isMeta && st.hallOfFame.length > 0 ? 54 : 8;
    const gridH = mh - (gridTop - my) - footerH - 8;
    const colW = Math.floor((mw - 28) / 2);
    const rowH = Math.floor((gridH - 16) / 3);

    this.zones.upgradeCards = [];
    this.zones.metaUpgradeCards = [];

    if (!isMeta) {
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
        ctx.fillText(u.name, r.x + 8, r.y + 18, colW - 60);

        ctx.textAlign = 'right';
        ctx.font = 'bold 8.5px ui-monospace, monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(u.isConsumable ? `用${lv}次` : `Lv.${lv}/${u.maxLevel}`, r.x + colW - 7, r.y + 18);
        ctx.textAlign = 'left';

        ctx.font = '8.5px system-ui, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        this.drawWrappedTextLeft(ctx, u.desc, r.x + 8, r.y + 33, colW - 14, 12.5, 4);

        const btnR: Rect = { x: r.x + 8, y: r.y + rowH - 27, width: colW - 16, height: 21 };
        this.drawPixelBox(ctx, btnR, maxed ? '#1e293b' : canBuy ? '#16354d' : '#1b1d26', maxed ? '#475569' : canBuy ? '#fde047' : '#475569');
        ctx.textAlign = 'center';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillStyle = maxed ? '#64748b' : canBuy ? '#fde047' : '#f87171';
        ctx.fillText(maxed ? '已满级' : `${u.isConsumable ? '立即注入' : '升级'} · ${cost}★`, btnR.x + btnR.width / 2, btnR.y + 14);
        ctx.textAlign = 'left';
      });
    } else {
      META_UPGRADES.forEach((u, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const r: Rect = { x: mx + 10 + col * (colW + 8), y: gridTop + row * (rowH + 8), width: colW, height: rowH };
        this.zones.metaUpgradeCards.push({ id: u.id, rect: r });

        const lv = st.metaUpgrades[u.id] || 0;
        const maxed = lv >= u.maxLevel;
        const cost = this.engine.getMetaUpgradeCost(u.id);
        const canBuy = !maxed && st.labPoints >= cost;

        this.drawPixelBox(ctx, r, canBuy ? '#241835' : '#131722', maxed ? '#334155' : canBuy ? u.color : '#334155');
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillStyle = u.color;
        ctx.fillText(u.name, r.x + 8, r.y + 17, colW - 52);

        ctx.textAlign = 'right';
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`Lv.${lv}/${u.maxLevel}`, r.x + colW - 8, r.y + 17);
        ctx.textAlign = 'left';

        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        this.drawWrappedTextLeft(ctx, u.desc, r.x + 8, r.y + 32, colW - 14, 12.5, 4);

        const btnR: Rect = { x: r.x + 8, y: r.y + rowH - 26, width: colW - 16, height: 20 };
        this.drawPixelBox(ctx, btnR, maxed ? '#1e293b' : canBuy ? '#3b1d5a' : '#1b1d26', maxed ? '#475569' : canBuy ? '#e879f9' : '#475569');
        ctx.textAlign = 'center';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillStyle = maxed ? '#64748b' : canBuy ? '#f0abfc' : '#f87171';
        ctx.fillText(maxed ? '永久满级' : `永久强化 · ${cost}✨`, btnR.x + btnR.width / 2, btnR.y + 14);
        ctx.textAlign = 'left';
      });

      // Hall of Fame Legends strip at bottom of Meta Lab!
      if (st.hallOfFame.length > 0) {
        const hy = my + mh - 52;
        this.drawPixelBox(ctx, { x: mx + 10, y: hy, width: mw - 20, height: 44 }, '#121826', '#facc15');
        ctx.font = 'bold 9.5px system-ui, sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`👑 创世英杰名人堂（最近记载 ${st.hallOfFame.length} 位）`, mx + 18, hy + 15);
        const top2 = st.hallOfFame
          .slice(0, 2)
          .map((h) => `${h.factionName}·${h.title}${h.name}(第${h.year}年)`)
          .join('  |  ');
        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(top2, mx + 18, hy + 32, mw - 36);
      }
    }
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
      isNewDish ? `🌍 开辟第 ${st.dishes.length + 1} 座并行世界` : `🗺 切换创世地形 (${st.mapsPlayed.length}/${MAPS.length})`,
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
      isNewDish ? '多座微缩世界同步演进！后续版本还将开启跨世界远征军与输粮。' : '6 种地貌与部落格局各不相同；每次开新局默认随机，亦可在此自选。',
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
    ctx.fillText(isNewDish ? '🎲 随机开辟一座新世界' : '🎲 随机抽取新地形重开', w / 2, rndRect.y + 18);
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
    ctx.fillText(`🏆 创世成就 (${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}) · 史诗结局 (${st.endingsSeen.length}/${ENDING_LIST.length})`, mx + 12, my + 24, mw - 58);

    const closeRect: Rect = { x: mx + mw - 36, y: my + 8, width: 26, height: 24 };
    this.zones.achCloseBtn = closeRect;
    this.drawPixelBox(ctx, closeRect, '#2d1a24', '#fb7185');
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#ffe4e6';
    ctx.textAlign = 'center';
    ctx.fillText('×', closeRect.x + 13, closeRect.y + 17);

    const tabs: Array<{ key: ModalTab; label: string; color: string }> = [
      { key: 'evolve', label: '演进', color: '#4ade80' },
      { key: 'rivalry', label: '争霸', color: '#fbbf24' },
      { key: 'mutate', label: '奇变', color: '#38bdf8' },
      { key: 'rebel', label: '史诗', color: '#e879f9' },
      { key: 'specimens', label: '结局', color: '#fb7185' },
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
      const rows = Math.ceil(ENDING_LIST.length / 2);
      const colW = Math.floor((mw - 26) / 2);
      const rowH = Math.floor((bodyH - (rows - 1) * 4) / rows);
      ENDING_LIST.forEach((end, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const rx = mx + 10 + col * (colW + 6);
        const ry = bodyTop + row * (rowH + 4);
        const seen = st.endingsSeen.includes(end.id);
        this.drawPixelBox(ctx, { x: rx, y: ry, width: colW, height: rowH }, seen ? '#1e2636' : '#13151c', seen ? end.color : '#333a48');
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillStyle = seen ? end.color : '#64748b';
        ctx.fillText(seen ? end.title.replace('结局：', '') : `史诗结局 #${i + 1} ???`, rx + 8, ry + 15, colW - 14);
        ctx.font = '8.5px system-ui, sans-serif';
        ctx.fillStyle = seen ? '#cbd5e1' : '#64748b';
        this.drawWrappedTextLeft(ctx, seen ? end.tag : end.hint, rx + 8, ry + 28, colW - 14, 11.5, 3);
      });
    } else {
      const list = ACHIEVEMENTS.filter((a) => a.branch === this.activeModalTab);
      const itemH = Math.min(54, Math.floor((bodyH - (list.length - 1) * 4) / list.length));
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
    ctx.fillText(`第 ${st.totalRuns + 1} 世 · 已历世界 ${st.mapsPlayed.length}/${MAPS.length} · 永久保存`, mx + 12, my + mh - 14);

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
    const mh = 368;
    const mx = Math.floor((w - mw) / 2);
    const my = Math.floor((h - mh) / 2);
    this.drawPixelBox(ctx, { x: mx, y: my, width: mw, height: mh }, '#151b28', cfg.color);

    ctx.textAlign = 'center';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillStyle = cfg.color;
    ctx.fillText(`CHRONICLE #0${st.totalRuns + 1} · ${mapCfg.shortName} · ${cfg.tag}`, w / 2, my + 26);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cfg.title, w / 2, my + 56);
    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    this.drawWrappedText(ctx, cfg.desc, w / 2, my + 82, mw - 34, 17, 3);

    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`历时 ${st.year} 年 · 同盟 ${st.stats.alliancesFormed}次 · 战事 ${st.stats.warsFought}场`, w / 2, my + 150);
    ctx.fillStyle = '#e879f9';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(`✨ 本局收获 +${st.lastRunLabPointsEarned} ✨ 创世遗珍（现有 ${st.labPoints}✨）`, w / 2, my + 176);
    ctx.fillStyle = '#fde047';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(`结局 ${st.endingsSeen.length}/${ENDING_LIST.length} · 成就 ${st.unlockedAchievements.length}/${ACHIEVEMENTS.length}`, w / 2, my + 198);
    ctx.fillStyle = '#4ade80';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('✓ 永久遗珍、成就、神力与英杰名人堂均已保存', w / 2, my + 220);

    const metaBtn: Rect = { x: mx + 12, y: my + 236, width: mw - 24, height: 38 };
    this.zones.endingMetaLabBtn = metaBtn;
    this.drawPixelBox(ctx, metaBtn, '#2e1647', '#c084fc');
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#f0abfc';
    ctx.fillText(`✨ 花费 ${st.labPoints}✨ 强化永久遗珍再创世`, w / 2, metaBtn.y + 24);

    const btnW = Math.floor((mw - 34) / 2);
    const btn1: Rect = { x: mx + 12, y: my + 284, width: btnW, height: 42 };
    const btn2: Rect = { x: mx + 22 + btnW, y: my + 284, width: btnW, height: 42 };
    this.zones.restartBtn = btn1;
    this.zones.endingSwitchMapBtn = btn2;

    this.drawPixelBox(ctx, btn1, '#163554', '#38bdf8');
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('🎲 随机新世', btn1.x + btnW / 2, btn1.y + 26);

    this.drawPixelBox(ctx, btn2, '#1f2b3d', '#fde047');
    ctx.fillStyle = '#fde047';
    ctx.fillText('🗺 自选地图', btn2.x + btnW / 2, btn2.y + 26);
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
    const isTrailPunct = (ch: string): boolean => ch === '。' || ch === '！' || ch === '，' || ch === '；';
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line.length > 0 && !isTrailPunct(ch)) {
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
    const isTrailPunct = (ch: string): boolean => ch === '。' || ch === '！' || ch === '，' || ch === '；';
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line.length > 0 && !isTrailPunct(ch)) {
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
