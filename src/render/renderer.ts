import { SCENES, nightAt } from '../core/acts';
import { drawActBoat, drawActBuilding, drawActCitizen, drawActInfrastructure, drawActSickOverlays, drawActSkyline, drawActWar, drawNight } from './actWorld';
import { BIOMES, getFactionBiomeStats } from '../core/biomes';
import {
  DROPPER_BY_ID,
  ERAS,
  MAP_BY_ID,
  SEASON_BY_ID,
} from '../core/config';
import { getFactionName, getRelation } from '../core/ecosystem';
import { TUTORIAL_RESCUE_RADIUS, type GameEngine } from '../core/engine';
import { WORLD_RADIUS, WORLD_SIZE } from '../core/terrain';
import { SEA_REGIONS } from '../core/ocean';
import type {
  ActiveDrawer,
  DropperId,
  FactionId,
  SpeedMultiplier,
  WeatherType,
} from '../core/types';
import type { PlatformAdapter, Rect } from '../platform/adapter';
import {
  EMPTY_RECT,
  createEmptyDrawerZones,
  drawActiveDrawer,
  drawEndingSummaryModal,
  drawEventDecisionModal,
  drawGlassCard,
  drawGlassPanel,
  drawInspectorCard,
  drawLawDecisionModal,
  drawWrappedText,
  type DrawerHitZones,
} from './drawers';
import {
  BUILDING_SPRITES,
  DROPPER_SPRITES,
  EXTRA_SPRITES,
  drawSprite,
  spriteForAchievementIcon,
} from './sprites';
import { OceanView } from './oceanView';

export interface HudHitZones {
  speedBtn: Rect;
  menuBtn: Rect;
  statusPillBtn: Rect;
  eventBadgeBtn: Rect;
  prayerBtn: Rect;
  legacyBtn: Rect;
  pactOpportunityBtn: Rect;
  factionBadges: Array<{ faction: FactionId; rect: Rect }>;
  zoomInBtn: Rect;
  zoomResetBtn: Rect;
  zoomOutBtn: Rect;
  expeditionBtn: Rect;
  modeToggleBtn: Rect;
  activeToolClearBtn: Rect;
  bottomTabs: Array<{ drawer: ActiveDrawer; rect: Rect }>;
  tutNextBtn: Rect;
  tutSkipBtn: Rect;
  drawer: DrawerHitZones;
}

function hitRect(r: Rect, x: number, y: number): boolean {
  return r.width > 0 && r.height > 0 && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.floor(n)}`;
}

const WEATHER_ICONS: Record<WeatherType, string> = {
  clear: '☀',
  acid_rain: '🌧',
  smog_fog: '🌫',
  aurora: '🌌',
  mag_storm: '⚡',
  blizzard: '❄',
};

const SPEED_CYCLE: SpeedMultiplier[] = [1, 2, 3, 0];

export class GameRenderer {
  private readonly engine: GameEngine;
  private readonly adapter: PlatformAdapter;
  private ctx: CanvasRenderingContext2D | null = null;
  private animTime = 0;
  private readonly ocean = new OceanView();
  private expandedAct: string | null = null;
  private actButtons: Rect[] = [];
  private actCard: Rect = EMPTY_RECT;
  private actPanel: Rect = EMPTY_RECT;
  private actTools: Array<{ id: DropperId; rect: Rect }> = [];

  zones: HudHitZones = {
    speedBtn: { ...EMPTY_RECT },
    menuBtn: { ...EMPTY_RECT },
    statusPillBtn: { ...EMPTY_RECT },
    eventBadgeBtn: { ...EMPTY_RECT },
    prayerBtn: { ...EMPTY_RECT },
    legacyBtn: { ...EMPTY_RECT },
    pactOpportunityBtn: { ...EMPTY_RECT },
    factionBadges: [],
    zoomInBtn: { ...EMPTY_RECT },
    zoomResetBtn: { ...EMPTY_RECT },
    zoomOutBtn: { ...EMPTY_RECT },
    expeditionBtn: { ...EMPTY_RECT },
    modeToggleBtn: { ...EMPTY_RECT },
    activeToolClearBtn: { ...EMPTY_RECT },
    bottomTabs: [],
    tutNextBtn: { ...EMPTY_RECT },
    tutSkipBtn: { ...EMPTY_RECT },
    drawer: createEmptyDrawerZones(),
  };

  constructor(engine: GameEngine, adapter: PlatformAdapter) {
    this.engine = engine;
    this.adapter = adapter;
    this.ctx = adapter.getCanvas().getContext('2d');
  }

  isOverlayBlockingDish(): boolean {
    const st = this.engine.state;
    return (
      st.phase === 'ending' ||
      st.activeDrawer !== 'none' ||
      st.activeEvent !== null ||
      st.pendingLawChoices.length > 0
    );
  }

  handleUiTap(x: number, y: number): boolean {
    const st = this.engine.state;
    const dz = this.zones.drawer;

    // 1. Ending modal
    if (st.phase === 'ending') {
      if (hitRect(dz.endingEndlessBtn, x, y)) {
        this.engine.continueEndless();
      } else if (hitRect(dz.endingRestartBtn, x, y)) {
        this.engine.resetGame(true);
      } else if (hitRect(dz.endingSwitchMapBtn, x, y)) {
        this.engine.resetGame(true);
        this.engine.setRealmDrawerTab('worlds');
        this.engine.setActiveDrawer('realm');
      } else if (hitRect(dz.endingMetaBtn, x, y)) {
        this.engine.resetGame(true);
        this.engine.setUpgradeModalTab('meta');
        this.engine.setActiveDrawer('altar');
      }
      return true;
    }

    // 2. Interactive tutorial controls (Steps 1-3 allow taps to pass through to drawers & world!)
    if (st.tutorialStep > 0) {
      if (hitRect(this.zones.tutSkipBtn, x, y)) {
        this.engine.skipTutorial();
        return true;
      }
      if (hitRect(this.zones.tutNextBtn, x, y)) {
        this.engine.advanceTutorial();
        return true;
      }
      if (st.tutorialStep >= 4) {
        return true;
      }
    }

    // 3. Decision Modals (Event / Alliance Fusion / Contextual Laws)
    if (st.activeEvent !== null) {
      for (const ch of dz.eventChoices) {
        if (hitRect(ch.rect, x, y)) {
          this.engine.resolveDishEvent(ch.id);
          return true;
        }
      }
      return true;
    }

    if (st.pendingLawChoices.length > 0) {
      if (hitRect(dz.lawRerollBtn, x, y)) {
        this.engine.rerollLaws();
        return true;
      }
      for (const lc of dz.lawCards) {
        if (hitRect(lc.rect, x, y)) {
          this.engine.pickLaw(lc.id);
          return true;
        }
      }
      return true;
    }

    // 4. Bottom 4-Tab Bar (always clickable even when a drawer is open so user can switch drawers in 1 tap!)
    for (const bt of this.zones.bottomTabs) {
      if (hitRect(bt.rect, x, y)) {
        this.engine.setActiveDrawer(bt.drawer);
        return true;
      }
    }

    // 5. Active Secondary Drawer interactions
    if (st.activeDrawer !== 'none') {
      if (hitRect(dz.closeBtn, x, y) || hitRect(dz.backdropDismiss, x, y)) {
        this.engine.setActiveDrawer('none');
        return true;
      }

      if (st.activeDrawer === 'miracles') {
        for (const ct of dz.miracleCatTabs) {
          if (hitRect(ct.rect, x, y)) {
            this.engine.state.dockPage = ct.page;
            this.engine.sfx.playTap();
            return true;
          }
        }
        for (const mc of dz.miracleCards) {
          if (hitRect(mc.rect, x, y)) {
            this.engine.selectDropper(mc.id, true);
            return true;
          }
        }
        return true;
      }

      if (st.activeDrawer === 'realm') {
        for (const rt of dz.realmTabs) {
          if (hitRect(rt.rect, x, y)) {
            this.engine.setRealmDrawerTab(rt.tab);
            return true;
          }
        }
        if (st.realmDrawerTab === 'biomes') {
          for (const fc of dz.factionFocusCards) {
            if (hitRect(fc.rect, x, y)) {
              const pt = this.engine.terrain.factionCenters[fc.faction];
              this.engine.setActiveDrawer('none');
              this.engine.focusCameraOn(pt.x, pt.y, 1.85);
              this.engine.setInspectTarget({ kind: 'faction', faction: fc.faction });
              return true;
            }
          }
        } else {
          for (const ds of dz.dishSlotBtns) {
            if (hitRect(ds.rect, x, y)) {
              this.engine.switchDish(ds.index);
              this.engine.setActiveDrawer('none');
              return true;
            }
          }
          if (hitRect(dz.addDishBtn, x, y)) {
            const cost = this.engine.getNewDishCost();
            if (st.faith >= cost) {
              const pool = ['pangea_tribes', 'four_archipelago', 'ring_atoll', 'volcanic_rift', 'glacier_shatter', 'fungal_network'] as const;
              const pick = pool.find((m) => !st.dishes.some((d) => d.mapId === m)) ?? pool[0];
              this.engine.createSecondOrThirdDish(pick);
            } else {
              this.engine.pushInfoToast(`开辟新世界需 ★${cost}`, 'warn');
            }
            return true;
          }
          if (hitRect(dz.mapRandomBtn, x, y)) {
            this.engine.selectRandomMap();
            return true;
          }
          for (const mc of dz.mapCards) {
            if (hitRect(mc.rect, x, y)) {
              if (mc.id === st.mapId) this.engine.setActiveDrawer('none');
              else this.engine.selectMap(mc.id);
              return true;
            }
          }
        }
        return true;
      }

      if (st.activeDrawer === 'altar') {
        for (const at of dz.altarTabs) {
          if (hitRect(at.rect, x, y)) {
            this.engine.setUpgradeModalTab(at.tab);
            return true;
          }
        }
        if (st.upgradeModalTab === 'run') {
          for (const uc of dz.labUpgradeCards) {
            if (hitRect(uc.rect, x, y)) {
              this.engine.buyLabUpgrade(uc.id);
              return true;
            }
          }
        } else {
          for (const mc of dz.metaUpgradeCards) {
            if (hitRect(mc.rect, x, y)) {
              this.engine.buyMetaUpgrade(mc.id);
              return true;
            }
          }
        }
        return true;
      }

      if (st.activeDrawer === 'chronicle') {
        for (const ct of dz.chronicleTabs) {
          if (hitRect(ct.rect, x, y)) {
            this.engine.setChronicleDrawerTab(ct.tab);
            return true;
          }
        }
        for (const bt of dz.achBranchTabs) {
          if (hitRect(bt.rect, x, y)) {
            this.engine.setAchBranch(bt.branch);
            return true;
          }
        }
        if (hitRect(dz.achResetBtn, x, y)) {
          this.engine.requestResetMeta();
          return true;
        }
        return true;
      }

      if (st.activeDrawer === 'menu') {
        if (hitRect(dz.menuMuteBtn, x, y)) {
          this.engine.toggleMute();
        } else if (hitRect(dz.menuTutorialBtn, x, y)) {
          this.engine.restartTutorial();
        } else if (hitRect(dz.menuRestartBtn, x, y)) {
          this.engine.setActiveDrawer('none');
          this.engine.resetGame(false);
        }
        return true;
      }
      return true;
    }

    // 6. Inspector Card quick actions
    if (st.inspectTarget) {
      if (st.inspectTarget.kind === 'faction' && hitRect(dz.inspectFollowBtn, x, y)) {
        this.engine.toggleFollowFaction(st.inspectTarget.faction);
        return true;
      }
      if (hitRect(dz.inspectCloseBtn, x, y)) {
        this.engine.setInspectTarget(null);
        return true;
      }
      if (hitRect(dz.inspectZoomBtn, x, y)) {
        const d = this.engine.activeDish();
        const target = st.inspectTarget;
        if (target.kind === 'citizen') {
          const c = d.citizens.find((it) => it.id === target.citizenId);
          if (c) this.engine.focusCameraOn(c.x, c.y, 2.2);
        } else {
          const pt = this.engine.terrain.factionCenters[target.faction];
          this.engine.focusCameraOn(pt.x, pt.y, 1.9);
        }
        if (st.tutorialStep === 3) this.engine.advanceTutorial();
        return true;
      }
    }

    // 7. Minimalist Main-Screen Floating Controls
    if (hitRect(this.zones.speedBtn, x, y)) {
      const idx = SPEED_CYCLE.indexOf(st.speedMultiplier);
      const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
      this.engine.setSpeed(next);
      return true;
    }
    if (hitRect(this.zones.menuBtn, x, y)) {
      this.engine.setActiveDrawer('menu');
      return true;
    }
    const tool = this.actTools.find((control) => hitRect(control.rect, x, y));
    if (tool) {
      const f = this.engine.focusCard;
      this.engine.focusCameraOn(f.x, f.y, 1.45);
      this.engine.selectDropper(tool.id);
      return true;
    }
    const choice = this.actButtons.findIndex((rect) => hitRect(rect, x, y));
    if (choice >= 0) {
      this.engine.selectActChoice(choice);
      this.expandedAct = null;
      return true;
    }
    if (this.expandedAct && hitRect(this.actPanel, x, y)) {
      return true;
    }
    if (hitRect(this.actCard, x, y)) {
      const f = this.engine.focusCard;
      this.engine.focusCameraOn(f.x, f.y, 1.5);
      if (f.decision) this.expandedAct = this.expandedAct === f.decision ? null : f.decision;
      return true;
    }
    if (this.expandedAct && this.actPanel.width > 0) {
      this.expandedAct = null;
      return true;
    }
    if (hitRect(this.zones.statusPillBtn, x, y)) {
      const dish = this.engine.activeDish();
      const prayer = dish.prayer;
      if (prayer && prayer.faction === dish.followedFaction && st.tutorialStep === 0) {
        this.engine.focusCameraOn(prayer.x, prayer.y, 1.65);
        return true;
      }
      this.engine.setRealmDrawerTab('biomes');
      this.engine.setActiveDrawer('realm');
      return true;
    }
    if (st.pendingEventBanner && hitRect(this.zones.eventBadgeBtn, x, y)) {
      this.engine.openPendingEvent();
      return true;
    }
    if (hitRect(this.zones.zoomInBtn, x, y)) {
      const site = this.engine.openingRescueSite;
      if (site && st.tutorialStep === 3) this.engine.focusCameraOn(site.x, site.y);
      else this.engine.zoomCameraBy(1.3);
      if (st.tutorialStep === 3) this.engine.advanceTutorial();
      return true;
    }
    if (hitRect(this.zones.zoomOutBtn, x, y)) {
      this.engine.zoomCameraBy(1 / 1.3);
      return true;
    }
    if (hitRect(this.zones.expeditionBtn, x, y)) {
      this.engine.handleExpeditionControl();
      return true;
    }
    if (hitRect(this.zones.zoomResetBtn, x, y)) {
      this.engine.resetCamera();
      return true;
    }
    if (hitRect(this.zones.modeToggleBtn, x, y)) {
      this.engine.setInteractionMode(st.selectedDropper ? 'hand' : 'cast');
      return true;
    }
    if (st.selectedDropper && hitRect(this.zones.activeToolClearBtn, x, y)) {
      this.engine.selectDropper(null);
      return true;
    }
    if (hitRect(this.zones.prayerBtn, x, y)) return this.engine.equipPrayerMiracle();
    if (hitRect(this.zones.legacyBtn, x, y)) return this.engine.openLegacySite();
    if (hitRect(this.zones.pactOpportunityBtn, x, y)) return this.engine.equipPactOpportunity();
    if (!st.selectedDropper) {
      const badge = this.zones.factionBadges.find((candidate) => hitRect(candidate.rect, x, y));
      if (badge) {
        this.engine.setInspectTarget({ kind: 'faction', faction: badge.faction });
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

    // Lightracer Ultra-Slim Layout: 76%+ of vertical height dedicated to the living world!
    const topBarY = Math.max(6, safe.top + 4);
    const topBarH = 42;
    const bottomBarH = 56 + safe.bottom;
    const bottomBarY = height - bottomBarH;

    const stageTop = topBarY + topBarH + 6;
    const stageBottom = bottomBarY;
    const availH = Math.max(220, stageBottom - stageTop);
    const dishR = Math.max(1, Math.floor(Math.min(width * 0.486, availH * 0.29)));
    const dishCX = Math.floor(width / 2);
    const dishCY = Math.floor(stageTop + availH / 2);
    this.engine.updateDishTransform(dishCX, dishCY, dishR, width, height, stageTop - 6, stageBottom);

    const st = this.engine.state;
    const rebel = st.rebellion.active;

    // 1. Deep space subtle grid background
    this.drawSpaceBackdrop(ctx, width, height, rebel);

    // 2. A full-width ocean viewport with a movable camera (no ctx.clip for Douyin Canvas2D compatibility).
    const shakeX = st.shakeTimer > 0 ? (Math.random() - 0.5) * st.shakeMag * (st.shakeTimer / 0.3) : 0;
    const shakeY = st.shakeTimer > 0 ? (Math.random() - 0.5) * st.shakeMag * (st.shakeTimer / 0.3) : 0;
    this.zones.factionBadges = [];
    ctx.save();
    this.ocean.drawSea(ctx, this.engine, this.animTime);
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawPetriDish(ctx, dishCX, dishCY, dishR);
    ctx.restore();
    this.ocean.drawFog(ctx, this.engine, this.animTime);
    this.ocean.drawExploration(ctx, this.engine);
    this.drawOpeningRescueMarker(ctx);
    this.drawWorldOpportunities(ctx);
    ctx.restore();

    // 3. Slim Single Top Bar + Subtle Floating Status/Event/Zoom Controls
    this.drawSlimTopBar(ctx, width, topBarY, topBarH, capsule);
    this.drawFloatingStagePills(ctx, width, stageTop, bottomBarY, capsule);
    this.drawActCard(ctx, width, stageTop, bottomBarY);

    // 4. Rebellion UFOs & Eraser Trail
    if (rebel) this.drawRebellionEntities(ctx, width, bottomBarY);
    this.drawEraserTrail(ctx);
    this.drawScreenSpacePopups(ctx);
    this.drawMcToasts(ctx, width, stageTop + (st.tutorialStep > 0 ? 122 : 91), st.tutorialStep > 0 ? 1 : 2);

    // 5. On-demand Lightweight Inspector Card OR Active Tool Pill
    if (st.inspectTarget && st.activeDrawer === 'none') {
      drawInspectorCard(ctx, this.engine, width, bottomBarY, this.zones.drawer);
      this.zones.activeToolClearBtn = { ...EMPTY_RECT };
    } else {
      this.zones.drawer.inspectCloseBtn = { ...EMPTY_RECT };
      this.zones.drawer.inspectZoomBtn = { ...EMPTY_RECT };
      this.zones.drawer.inspectFollowBtn = { ...EMPTY_RECT };
      this.drawActiveToolPill(ctx, width, bottomBarY);
    }

    // 6. Active Secondary Drawer (semi-transparent slide-up panel)
    if (st.activeDrawer !== 'none') {
      drawActiveDrawer(ctx, this.engine, width, height, bottomBarY, this.zones.drawer);
    }

    // 7. Minimalist 4-Tab Bottom Bar
    this.drawMinimalBottomBar(ctx, width, height, bottomBarY, safe.bottom);

    // 8. Decision Modals (Events / Alliance Fusion / Contextual Laws) & Ending
    if (st.activeEvent !== null && st.phase !== 'ending') {
      drawEventDecisionModal(ctx, this.engine, width, height, this.zones.drawer);
    } else if (st.pendingLawChoices.length > 0 && st.phase !== 'ending') {
      drawLawDecisionModal(ctx, this.engine, width, height, this.zones.drawer);
    }

    if (st.tutorialStep > 0 && st.phase !== 'ending') {
      this.drawTutorialOverlay(ctx, width, stageTop);
    }

    if (st.phase === 'ending') {
      drawEndingSummaryModal(ctx, this.engine, width, height, this.zones.drawer);
    }

    ctx.restore();
  }

  private drawSpaceBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, rebel: boolean): void {
    ctx.fillStyle = rebel ? '#120810' : '#091020';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rebel ? 'rgba(38,14,28,0.55)' : 'rgba(18,30,52,0.55)';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.45, Math.max(w, h) * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Ultra-faint astronomical coordinate lines (Lightracer mood)
    ctx.strokeStyle = rebel ? 'rgba(244,63,94,0.06)' : 'rgba(56,189,248,0.045)';
    ctx.lineWidth = 1;
    const step = 32;
    ctx.beginPath();
    for (let x = 16; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 16; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  private drawSlimTopBar(ctx: CanvasRenderingContext2D, w: number, y: number, h: number, capsule: Rect): void {
    const st = this.engine.state;
    const eraCfg = ERAS[st.era];

    // Translucent hairline top strip
    drawGlassCard(ctx, { x: 8, y, width: w - 16, height: h }, 'rgba(10, 16, 30, 0.86)', 'rgba(148, 163, 184, 0.22)');

    // Left: Core 3 metrics only (★ Faith, ◈ Entropy, 👥 Pop)
    ctx.font = 'bold 11.5px ui-monospace, monospace';
    ctx.fillStyle = st.faith <= 6 ? '#fb7185' : '#fde047';
    ctx.fillText(`★${fmtNum(st.faith)}`, 16, y + 17);

    ctx.fillStyle = '#38bdf8';
    const entTxt = st.rebellion.active
      ? `${Math.round(st.rebellion.progress * 100)}%`
      : `◈${fmtNum(st.entropy)}`;
    ctx.fillText(entTxt, 68, y + 17);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillText(`👥${st.citizens.length}`, 124, y + 17);

    // Subtle 2nd sub-line: Year + Era short + thin progress bar
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillStyle = st.rebellion.active ? '#fda4af' : '#94a3b8';
    ctx.fillText(`第${st.year}年 · ${eraCfg.name}`, 16, y + 33);

    const barX = 122;
    const rightBound = this.adapter.getPlatformName() === 'web' ? w - 82 : capsule.x - 76;
    const barW = Math.max(40, Math.min(92, rightBound - barX - 6));
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(barX, y + 27, barW, 5);
    const ratio = st.rebellion.active
      ? Math.max(0, st.dishIntegrity / 100)
      : Math.max(0, Math.min(1, st.entropy / Math.max(1, eraCfg.entropyGoal)));
    ctx.fillStyle = st.rebellion.active ? '#f43f5e' : '#38bdf8';
    ctx.fillRect(barX, y + 27, Math.round(barW * ratio), 5);

    // Right: Speed cycle pill + System Gear icon (respecting Douyin capsule!)
    const menuX = Math.min(w - 38, this.adapter.getPlatformName() === 'web' ? w - 38 : capsule.x - 32);
    const speedX = menuX - 40;
    this.zones.speedBtn = { x: speedX, y: y + 8, width: 34, height: 26 };
    this.zones.menuBtn = { x: menuX, y: y + 8, width: 26, height: 26 };

    const spdLabel = st.speedMultiplier === 0 ? '⏸' : `${st.speedMultiplier}x`;
    drawGlassCard(
      ctx,
      this.zones.speedBtn,
      st.speedMultiplier === 0 ? 'rgba(136,19,55,0.45)' : 'rgba(14,116,144,0.35)',
      st.speedMultiplier === 0 ? '#fb7185' : '#38bdf8',
    );
    ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillStyle = st.speedMultiplier === 0 ? '#fecdd3' : '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.fillText(spdLabel, this.zones.speedBtn.x + 17, this.zones.speedBtn.y + 17);

    drawGlassCard(ctx, this.zones.menuBtn, 'rgba(30,41,59,0.8)', 'rgba(148,163,184,0.35)');
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('⚙', this.zones.menuBtn.x + 13, this.zones.menuBtn.y + 17.5);
    ctx.textAlign = 'left';
  }

  private drawFloatingStagePills(
    ctx: CanvasRenderingContext2D,
    w: number,
    stageTop: number,
    bottomBarY: number,
    _capsule: Rect,
  ): void {
    const st = this.engine.state;
    const mapCfg = MAP_BY_ID[st.mapId];
    const sea = SEASON_BY_ID[st.season];
    const dish = this.engine.activeDish();
    const followed = dish.followedFaction;
    const prayer = dish.prayer;
    const watchedPrayer = followed && prayer?.faction === followed ? prayer : null;

    // 1. Top-left single slim floating telemetry pill (Map · Season/Temp · Ultra-short Status)
    const statusDetail = followed
      ? `★ ${getFactionName(st.mapId, followed)} · ${watchedPrayer ? (watchedPrayer.kind === 'fire' ? '求雨 ›' : '求粮 ›') : st.liveStatusLine}`
      : st.liveStatusLine;
    const weatherIcon = st.weather === 'clear' && nightAt(dish.timeSec) > 0.52 ? '🌙' : WEATHER_ICONS[st.weather];
    const climateText = weatherIcon === sea.icon ? `${sea.icon}${Math.round(st.temperature)}°` : `${sea.icon}${Math.round(st.temperature)}° ${weatherIcon}`;
    const statusText = `${mapCfg.shortName} · ${climateText} · ${statusDetail}`;
    ctx.font = '9.5px system-ui, sans-serif';
    const maxPillW = st.pendingEventBanner ? w - 122 : w - 24;
    const pillW = Math.min(maxPillW, Math.max(136, Math.ceil(ctx.measureText(statusText).width) + 20));
    const pillR: Rect = { x: 10, y: stageTop + 2, width: pillW, height: 22 };
    this.zones.statusPillBtn = pillR;

    const alertMode = st.famineActive || st.plagueActive || st.fires.length > 0 || Boolean(st.activeWar);
    drawGlassCard(
      ctx,
      pillR,
      alertMode ? 'rgba(69, 10, 26, 0.82)' : 'rgba(10, 16, 30, 0.78)',
      alertMode ? 'rgba(251,113,133,0.6)' : 'rgba(148,163,184,0.28)',
    );
    ctx.fillStyle = alertMode ? '#fecdd3' : '#cbd5e1';
    ctx.fillText(statusText, pillR.x + 10, pillR.y + 14.5, pillR.width - 18);

    // 2. Top-right pulsing Event Signal Pill (only when an event is ready!)
    if (st.pendingEventBanner && !st.activeEvent && st.phase !== 'ending') {
      const evR: Rect = { x: w - 104, y: stageTop + 2, width: 94, height: 24 };
      this.zones.eventBadgeBtn = evR;
      const pulse = Math.floor(this.animTime * 4) % 2 === 0;
      const urgent = st.pendingEventBanner.urgent;
      const watched = followed && (st.pendingEventBanner.primaryFaction === followed || st.pendingEventBanner.secondaryFaction === followed);
      drawGlassCard(
        ctx,
        evR,
        urgent ? 'rgba(136,19,55,0.92)' : 'rgba(113,63,18,0.92)',
        pulse ? '#fde047' : urgent ? '#fb7185' : '#38bdf8',
      );
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.fillText(`${watched ? '★' : '⚡'} 抉择 ${Math.ceil(st.pendingEventBanner.timeLeft)}s`, evR.x + 47, evR.y + 15.5);
      ctx.textAlign = 'left';
    } else {
      this.zones.eventBadgeBtn = { ...EMPTY_RECT };
    }

    // 3. Right-bottom compact vertical zoom & mode controls (out of the way of world center!)
    const ctrlX = w - 40;
    const baseBottom = st.inspectTarget || st.selectedDropper ? bottomBarY - 78 : bottomBarY - 14;
    const modeR: Rect = { x: ctrlX, y: baseBottom - 30, width: 32, height: 30 };
    const outR: Rect = { x: ctrlX, y: modeR.y - 30, width: 32, height: 24 };
    const rstR: Rect = { x: ctrlX, y: outR.y - 24, width: 32, height: 22 };
    const inR: Rect = { x: ctrlX, y: rstR.y - 26, width: 32, height: 24 };

    this.zones.zoomInBtn = inR;
    this.zones.zoomResetBtn = rstR;
    this.zones.zoomOutBtn = outR;
    this.zones.modeToggleBtn = modeR;

    const btnBg = 'rgba(10, 16, 30, 0.82)';
    const btnBd = 'rgba(148, 163, 184, 0.34)';
    drawGlassCard(ctx, inR, btnBg, btnBd);
    drawGlassCard(ctx, rstR, st.camZoom > 1.05 ? 'rgba(14,116,144,0.45)' : btnBg, st.camZoom > 1.05 ? '#38bdf8' : btnBd);
    drawGlassCard(ctx, outR, btnBg, btnBd);
    drawGlassCard(
      ctx,
      modeR,
      st.selectedDropper ? 'rgba(14,116,144,0.55)' : 'rgba(20,83,45,0.45)',
      st.selectedDropper ? '#38bdf8' : '#4ade80',
    );

    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('+', inR.x + 16, inR.y + 16.5);
    ctx.font = 'bold 8.5px ui-monospace, monospace';
    ctx.fillStyle = st.camZoom > 1.05 ? '#7dd3fc' : '#94a3b8';
    ctx.fillText(`${st.camZoom.toFixed(1)}x`, rstR.x + 16, rstR.y + 14);
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('−', outR.x + 16, outR.y + 16.5);

    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(st.selectedDropper ? '💧' : '✋', modeR.x + 16, modeR.y + 20);
    ctx.textAlign = 'left';
    this.drawExpeditionControl(ctx, w, bottomBarY, inR.y);
  }

  private drawActCard(ctx: CanvasRenderingContext2D, width: number, stageTop: number, bottom: number): void {
    this.actCard = EMPTY_RECT;
    this.actPanel = EMPTY_RECT;
    this.actTools = [];
    this.actButtons = [];
    const st = this.engine.state;
    if (st.tutorialStep > 0 || st.phase !== 'running' || st.activeDrawer !== 'none' || st.activeEvent || st.pendingLawChoices.length) return;
    const f = this.engine.focusCard;
    const box = { x: 10, y: stageTop + 28, width: Math.min(width - 20, 468), height: 53 };
    box.x = Math.floor((width - box.width) / 2);
    this.actCard = box;
    drawGlassCard(ctx, box, 'rgba(12,23,35,.92)', f.decision ? '#f2bc76' : 'rgba(113,191,195,.65)');
    ctx.fillStyle = '#f6eadb';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(f.title, box.x + 11, box.y + 19, box.width - 34);
    ctx.fillStyle = f.decision ? '#ffc685' : '#b6d0d4';
    ctx.font = '10px system-ui, sans-serif';
    const tools = f.tools.filter((id) => this.engine.isDropperUnlocked(id));
    const reserved = tools.length * 48;
    ctx.fillText(f.detail, box.x + 11, box.y + 37, box.width - 24 - reserved);
    ctx.fillStyle = '#e7cf95';
    ctx.fillText('›', box.x + box.width - 13, box.y + 19);
    for (const [i, id] of tools.entries()) {
      const r = { x: box.x + box.width - 49 - i * 48, y: box.y + 24, width: 43, height: 21 };
      drawGlassCard(ctx, r, 'rgba(28,66,74,.88)', '#498884');
      ctx.fillStyle = '#cbf5e8';
      ctx.fillText(DROPPER_BY_ID[id].shortName, r.x + 6, r.y + 14, r.width - 10);
      this.actTools.push({ id, rect: r });
    }
    if (f.progress !== undefined) {
      ctx.fillStyle = '#a0ecd2';
      ctx.fillRect(box.x + 5, box.y + 48, (box.width - 10) * f.progress, 2);
    }
    if (!f.decision || this.expandedAct !== f.decision) return;
    const scene = SCENES[f.decision];
    const total = 52 + scene.options.length * 55;
    const panel = { x: box.x, y: bottom - total - 8, width: box.width, height: total };
    this.actPanel = panel;
    drawGlassPanel(ctx, panel, '#e2ae72', 'rgba(12,22,34,.98)');
    ctx.fillStyle = '#ffe2ae';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('你的下一步', panel.x + 12, panel.y + 20);
    ctx.fillStyle = '#b6ced3';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(scene.text, panel.x + 12, panel.y + 36, panel.width - 24);
    for (const [i, [label, effect]] of scene.options.entries()) {
      const r = { x: panel.x + 9, y: panel.y + 44 + i * 55, width: panel.width - 18, height: 48 };
      this.actButtons.push(r);
      drawGlassCard(ctx, r, '#203540', '#568286');
      ctx.fillStyle = '#eaffe9';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(label, r.x + 8, r.y + 17, r.width - 16);
      ctx.fillStyle = '#b9d3cb';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(effect, r.x + 8, r.y + 34, r.width - 16);
    }
  }

  private drawExpeditionControl(ctx: CanvasRenderingContext2D, width: number, bottom: number, controlTop: number): void {
    this.zones.expeditionBtn = EMPTY_RECT;
    const st = this.engine.state;
    if (st.tutorialStep > 0 || this.isOverlayBlockingDish()) return;
    const dish = this.engine.activeDish();
    const targeting = this.engine.expeditionTargeting;
    const complete = dish.chartedRoutes.length === SEA_REGIONS.length;
    const r: Rect = { x: width - 76, y: controlTop - 43, width: 68, height: 36 };
    if (!complete) this.zones.expeditionBtn = r;
    drawGlassCard(ctx, r, 'rgba(8,26,43,0.94)', targeting ? '#fde68a' : '#7dd3fc');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = targeting ? '#fde68a' : '#e0f2fe';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(complete ? '海图完成' : dish.expedition ? '定位远征船' : targeting ? '取消选向' : '派船远征', r.x + r.width / 2, r.y + 15);
    ctx.fillStyle = '#a7c7d9';
    ctx.font = '9px system-ui, sans-serif';
    const detail = dish.expedition ? `航程 ${Math.floor(dish.expedition.progress * 100)}%` : `发现 ${dish.chartedRoutes.length}/${SEA_REGIONS.length}`;
    ctx.fillText(detail, r.x + r.width / 2, r.y + 29);
    if (targeting) {
      const hint: Rect = { x: (width - 182) / 2, y: bottom - 42, width: 182, height: 30 };
      drawGlassCard(ctx, hint, 'rgba(8,26,43,0.94)', '#fde68a');
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('点外围云层 · 确定远征方向', width / 2, hint.y + 19);
    }
    ctx.restore();
  }

  private drawActiveToolPill(ctx: CanvasRenderingContext2D, w: number, bottomBarY: number): void {
    const st = this.engine.state;
    if (!st.selectedDropper || st.activeDrawer !== 'none') {
      this.zones.activeToolClearBtn = { ...EMPTY_RECT };
      return;
    }
    const dr = DROPPER_BY_ID[st.selectedDropper];
    const cost = this.engine.getDropperCost(dr.id);
    const pw = 178;
    const pill: Rect = { x: Math.floor((w - pw) / 2), y: bottomBarY - 38, width: pw, height: 30 };
    drawGlassCard(ctx, pill, 'rgba(10, 18, 34, 0.92)', dr.color);
    drawSprite(ctx, `dr_${dr.id}`, DROPPER_SPRITES[dr.id], pill.x + 16, pill.y + 15, 2.0, true);
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(dr.shortName, pill.x + 31, pill.y + 19);
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillStyle = st.faith >= cost ? '#fde047' : '#fda4af';
    ctx.fillText(`★${cost} · 点地图施放`, pill.x + 60, pill.y + 19);

    const clrR: Rect = { x: pill.x + pill.width - 24, y: pill.y + 5, width: 18, height: 20 };
    this.zones.activeToolClearBtn = clrR;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('✕', clrR.x + 9, clrR.y + 14);
    ctx.textAlign = 'left';
  }

  private drawMinimalBottomBar(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    y: number,
    safeBottom: number,
  ): void {
    const st = this.engine.state;
    ctx.fillStyle = 'rgba(7, 12, 23, 0.94)';
    ctx.fillRect(0, y, w, h - y);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(0, y, w, 1);

    const tabs: Array<{ drawer: ActiveDrawer; icon: string; label: string; accent: string; dot?: boolean }> = [
      { drawer: 'miracles', icon: '💧', label: '神迹', accent: '#38bdf8' },
      { drawer: 'realm', icon: '🗺', label: '疆域', accent: '#4ade80' },
      { drawer: 'altar', icon: '⛩', label: '圣坛', accent: '#fde047', dot: this.engine.hasAffordableLabUpgrade() },
      { drawer: 'chronicle', icon: '📜', label: '史志', accent: '#c084fc' },
    ];

    const usableH = h - y - safeBottom;
    const gap = 8;
    const tabW = Math.floor((w - 20 - gap * (tabs.length - 1)) / tabs.length);
    this.zones.bottomTabs = [];

    for (let i = 0; i < tabs.length; i++) {
      const tb = tabs[i];
      const r: Rect = { x: 10 + i * (tabW + gap), y: y + 7, width: tabW, height: Math.max(40, usableH - 12) };
      this.zones.bottomTabs.push({ drawer: tb.drawer, rect: r });
      const active = st.activeDrawer === tb.drawer;

      drawGlassCard(
        ctx,
        r,
        active ? 'rgba(30, 58, 95, 0.65)' : 'rgba(15, 23, 42, 0.85)',
        active ? tb.accent : 'rgba(71, 85, 105, 0.35)',
      );

      ctx.textAlign = 'center';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(tb.icon, r.x + r.width / 2, r.y + 21);
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = active ? '#f8fafc' : '#94a3b8';
      ctx.fillText(tb.label, r.x + r.width / 2, r.y + 35);

      if (tb.dot) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(r.x + r.width - 10, r.y + 9, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.textAlign = 'left';
  }

  private drawPetriDish(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    const st = this.engine.state;
    const d = this.engine.activeDish();
    const t = this.animTime;
    const rebel = st.rebellion.active;
    const frozen = this.engine.isSeaFrozen();
    const mapCfg = MAP_BY_ID[st.mapId];
    const pixScale = (r * st.camZoom) / WORLD_RADIUS;

    const factionColor = (fac: FactionId): string => mapCfg.factions.find((f) => f.id === fac)?.color ?? '#facc15';

    ctx.save();

    // Draw zoomed & panned 320x320 terrain canvas pixel-perfectly!
    ctx.imageSmoothingEnabled = false;
    const baseTerrain = rebel
      ? this.engine.terrain.canvasRebel
      : frozen
        ? this.engine.terrain.canvasIce
        : this.engine.terrain.canvasNormal;
    const topLeft = this.engine.worldToScreen(0, 0);
    const drawSize = WORLD_SIZE * pixScale;
    ctx.drawImage(baseTerrain, topLeft.sx, topLeft.sy, drawSize, drawSize);

    if (!rebel && !frozen && st.smogLevel > 0.1) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.8, st.smogLevel * 0.62);
      ctx.drawImage(this.engine.terrain.canvasSmog, topLeft.sx, topLeft.sy, drawSize, drawSize);
      ctx.restore();
    }

    if (!rebel) drawNight(ctx, this.engine, this.engine.terrain.canvasNight, topLeft.sx, topLeft.sy, drawSize);

    // Shore shimmer
    if (!frozen) {
      const shimmerCol = rebel
        ? 'rgba(251,113,133,0.6)'
        : st.mapId === 'volcanic_rift'
          ? 'rgba(253,224,71,0.7)'
          : 'rgba(224,247,250,0.48)';
      for (let i = 0; i < this.engine.terrain.shorePoints.length; i += 5) {
        const sp = this.engine.terrain.shorePoints[i];
        if (Math.sin(t * 2.6 + sp.x * 0.3 + sp.y * 0.2) > 0.42) {
          const pt = this.engine.worldToScreen(sp.x, sp.y);
          ctx.fillStyle = shimmerCol;
          ctx.fillRect(Math.round(pt.sx), Math.round(pt.sy), 2, 2);
        }
      }
    }

    drawActInfrastructure(ctx, this.engine, pixScale, t);

    // Sprite scale adapts smoothly with zoom! (crisp panoramic at 1.0x -> lush detail at 2.4x)
    const sprScale = Math.max(1.05, Math.min(2.6, pixScale * 1.12));

    // Biome Natural Decor (Pine forests, Alpine rock peaks, Wheat tufts, Cacti/Palms, Ice crystals, Shrooms)
    for (const tr of this.engine.terrain.trees) {
      const pt = this.engine.worldToScreen(tr.x, tr.y);
      if (!this.isMarkerVisible(pt.sx, pt.sy)) continue;
      const sprite = EXTRA_SPRITES[tr.kind] ?? EXTRA_SPRITES.pine;
      ctx.globalAlpha = 1 - nightAt(d.timeSec) * 0.56;
      drawSprite(ctx, `dec_${tr.kind}`, sprite, pt.sx, pt.sy, sprScale * 0.85, true);
      ctx.globalAlpha = 1;
    }

    // Diplomatic Alliance & War Lines
    const actFacs = this.engine.terrain.activeFactions;
    for (let i = 0; i < actFacs.length; i++) {
      for (let j = i + 1; j < actFacs.length; j++) {
        const a = actFacs[i];
        const b = actFacs[j];
        if (!st.factionAlive[a] || !st.factionAlive[b]) continue;
        const rel = getRelation(d, a, b);
        if (rel === 'allied' || rel === 'war') {
          const p1 = this.engine.worldToScreen(this.engine.terrain.factionCenters[a].x, this.engine.terrain.factionCenters[a].y);
          const p2 = this.engine.worldToScreen(this.engine.terrain.factionCenters[b].x, this.engine.terrain.factionCenters[b].y);
          const fused = d.factionFusions[a]?.withFaction === b;
          ctx.save();
          ctx.strokeStyle = fused ? 'rgba(250,204,21,0.82)' : rel === 'allied' ? 'rgba(56,189,248,0.68)' : 'rgba(239,68,68,0.68)';
          ctx.lineWidth = fused ? 2.5 : 1.8;
          const dashLen = rel === 'allied' ? 6 : 3;
          const gapLen = rel === 'allied' ? 4 : 3;
          const period = dashLen + gapLen;
          const dx = p2.sx - p1.sx;
          const dy = p2.sy - p1.sy;
          const totalDist = Math.hypot(dx, dy);
          if (totalDist > 0.5) {
            const ux = dx / totalDist;
            const uy = dy / totalDist;
            const shift = ((t * (rel === 'allied' ? 12 : 20)) % period + period) % period;
            ctx.beginPath();
            for (let dist = -shift; dist < totalDist; dist += period) {
              const s0 = Math.max(0, dist);
              const s1 = Math.min(totalDist, dist + dashLen);
              if (s1 > s0) {
                ctx.moveTo(p1.sx + ux * s0, p1.sy + uy * s0);
                ctx.lineTo(p1.sx + ux * s1, p1.sy + uy * s1);
              }
            }
            ctx.stroke();
          }
          ctx.font = '10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(fused ? '👑' : rel === 'allied' ? '🕊' : '⚔', (p1.sx + p2.sx) / 2, (p1.sy + p2.sy) / 2 + 3);
          ctx.restore();
        }
      }
    }

    // Famine cracked earth tint
    for (const fac of actFacs) {
      if (st.factionAlive[fac] && (st.factionFood[fac] ?? 0) <= 6) {
        const cPt = this.engine.worldToScreen(this.engine.terrain.factionCenters[fac].x, this.engine.terrain.factionCenters[fac].y);
        const rad = 42 * st.camZoom;
        ctx.fillStyle = 'rgba(180,83,9,0.16)';
        ctx.beginPath();
        ctx.arc(cPt.sx, cPt.sy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(180,83,9,0.20)';
        ctx.beginPath();
        ctx.arc(cPt.sx, cPt.sy, rad * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Plague toxic green miasma pools
    for (const c of st.citizens) {
      if (c.infected > 0) {
        const pt = this.engine.worldToScreen(c.x, c.y);
        const mr = (18 + Math.sin(t * 5 + c.x) * 3) * st.camZoom;
        ctx.fillStyle = 'rgba(132,204,22,0.16)';
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(132,204,22,0.22)';
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, mr * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eraser clean quarantine zones
    for (const z of st.cleanZones) {
      const pt = this.engine.worldToScreen(z.x, z.y);
      const zr = z.radius * pixScale;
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

    // Boats
    for (const boat of st.boats) {
      const pt = this.engine.worldToScreen(boat.x, boat.y);
      const by = pt.sy + Math.sin(t * 4) * 1.5;
      drawActBoat(ctx, d, boat, pt.sx, by, sprScale * 0.83, t);
      if (boat.kind === 'war') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(pt.sx - 1), Math.round(by - 9 * sprScale * 0.6), 6, 3);
      }
    }

    // Buildings
    for (const b of st.buildings) {
      const pt = this.engine.worldToScreen(b.x, b.y);
      if (!this.isMarkerVisible(pt.sx, pt.sy)) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(pt.sx - 6 * sprScale * 0.7, pt.sy + 3.5 * sprScale * 0.7, 12 * sprScale * 0.7, 2.5);
      if (!drawActBuilding(ctx, this.engine, b, pt.sx, pt.sy, sprScale, t)) {
        drawSprite(ctx, `bld_${b.type}`, BUILDING_SPRITES[b.type], pt.sx, pt.sy, sprScale * 1.05, true);
      }
      if (b.type === 'farm' && (st.factionFood[b.faction] ?? 20) <= 6) {
        ctx.fillStyle = 'rgba(138,88,28,0.42)';
        ctx.fillRect(pt.sx - 6 * sprScale * 0.7, pt.sy - 6 * sprScale * 0.7, 12 * sprScale * 0.7, 10 * sprScale * 0.7);
      }

      if (b.type === 'tomb') {
        const tr = (st.mourningTimer > 0 ? 15 : 9) * st.camZoom;
        ctx.fillStyle = st.mourningTimer > 0 ? 'rgba(254,249,195,0.28)' : 'rgba(254,240,138,0.16)';
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy + 2, tr, 0, Math.PI * 2);
        ctx.fill();
      }

      if (b.hp < b.maxHp * 0.85) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(pt.sx - 3), Math.round(pt.sy - 7), 6, 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(pt.sx - 1), Math.round(pt.sy - 9), 3, 4);
      }

      if (b.type === 'turret') {
        ctx.strokeStyle = Math.floor(t * 8) % 2 === 0 ? '#f43f5e' : '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 13 * st.camZoom, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawActSkyline(ctx, this.engine, pixScale, t);
    drawActWar(ctx, this.engine, pixScale, t);
    drawActSickOverlays(ctx, this.engine, sprScale);

    // Relics / Anomaly drops
    for (const a of st.anomalies) {
      const pt = this.engine.worldToScreen(a.x, a.y);
      const bob = Math.sin(a.bobPhase) * 2.5;
      const ar = 13 * st.camZoom;
      ctx.fillStyle = 'rgba(253,224,71,0.20)';
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy + bob, ar, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(253,224,71,0.28)';
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy + bob, ar * 0.55, 0, Math.PI * 2);
      ctx.fill();
      const spr = a.kind === 'bottle' ? EXTRA_SPRITES.bottle : a.kind === 'core' ? EXTRA_SPRITES.core : EXTRA_SPRITES.crate;
      drawSprite(ctx, `anm_${a.kind}`, spr, pt.sx, pt.sy + bob, sprScale, true);
    }

    // Spreading Wildfires
    for (const fire of st.fires) {
      const pt = this.engine.worldToScreen(fire.x, fire.y);
      const flick = Math.sin(t * 14 + fire.x) * 2.5;
      const fr = (16 + flick) * st.camZoom;
      ctx.fillStyle = 'rgba(239,68,68,0.20)';
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(251,146,60,0.32)';
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, fr * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(Math.round(pt.sx - 4), Math.round(pt.sy - 4), 8, 7);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(pt.sx - 1), Math.round(pt.sy - 6), 3, 5);
    }

    // Citizens with Biome-Colored Pixel Outfits + Dual-Tone Fused Armor & Banners!
    for (const c of st.citizens) {
      const pt = this.engine.worldToScreen(c.x, c.y);
      if (!this.isMarkerVisible(pt.sx, pt.sy) || (c.illness?.mode === 'indoors' && !c.heldByGod)) continue;

      const bio = getFactionBiomeStats(d, c.faction);
      const bob =
        c.mutation === 'ghost'
          ? Math.sin(t * 4 + c.stepPhase) * 3
          : c.state === 'celebrate'
            ? -Math.abs(Math.sin(t * 10 + c.stepPhase)) * 5
            : c.state === 'walk' || c.state === 'forage' || c.state === 'fight' || c.state === 'flee' || c.state === 'riot'
              ? (Math.floor(c.stepPhase) % 2) * -1.8
              : 0;
      const cyPos = pt.sy + bob - (c.heldByGod ? 10 : 0);

      // Selected citizen highlight ring
      if (st.inspectTarget?.kind === 'citizen' && st.inspectTarget.citizenId === c.id) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.sx, cyPos, 10 * st.camZoom, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (c.infected > 0) {
        const px = Math.round(pt.sx);
        const py = Math.round(cyPos);
        const rPx = Math.max(4, Math.round(5.5 * st.camZoom));
        ctx.fillStyle = '#84cc16';
        ctx.fillRect(px - rPx, py - rPx, 2, 2);
        ctx.fillRect(px + rPx - 2, py - rPx, 2, 2);
        ctx.fillRect(px - rPx, py + rPx - 2, 2, 2);
        ctx.fillRect(px + rPx - 2, py + rPx - 2, 2, 2);
        if (Math.floor(t * 6 + c.stepPhase) % 2 === 0) {
          ctx.fillStyle = '#bef264';
          ctx.fillRect(px - 1, py - rPx - 2, 2, 2);
        }
      }

      drawActCitizen(ctx, this.engine, c, pt.sx, cyPos, sprScale, t, bio.outfit);

      // Carry item / War banner (Dual-Color Banner if Fused Alliance!)
      if (c.carry === 'banner' || c.role === 'rebel') {
        const bx = Math.round(pt.sx + 4 * sprScale * 0.7);
        const by = Math.round(cyPos - 9 * sprScale * 0.7);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(bx, by, 1.5, 11);
        if (c.role === 'rebel') {
          ctx.fillStyle = '#111827';
          ctx.fillRect(bx + 1.5, by, 7, 5);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(bx + 3.5, by + 1, 3, 3);
        } else if (bio.bannerSecondaryColor) {
          // Dual-color fused alliance war banner!
          ctx.fillStyle = bio.outfit.banner;
          ctx.fillRect(bx + 1.5, by, 7, 2.5);
          ctx.fillStyle = bio.bannerSecondaryColor;
          ctx.fillRect(bx + 1.5, by + 2.5, 7, 2.5);
        } else {
          ctx.fillStyle = bio.outfit.banner;
          ctx.fillRect(bx + 1.5, by, 7, 5);
        }
      } else if (c.carry === 'candle' || c.state === 'mourn') {
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(cyPos - 2), 2, 4);
      } else if (['grain', 'crate', 'wood'].includes(c.carry)) {
        const bx = Math.round(pt.sx + 4 * sprScale * 0.7);
        const by = Math.round(cyPos - 3);
        ctx.fillStyle = '#765041';
        ctx.fillRect(bx, by, 6, 5);
        ctx.fillStyle = c.carry === 'grain' ? '#f2ce7a' : '#c89667';
        ctx.fillRect(bx + 1, by + 1, 5, 2);
      } else if (c.carry === 'spear' || c.carry === 'rifle') {
        ctx.fillStyle = c.carry === 'rifle' ? '#94a3b8' : '#e2e8f0';
        ctx.fillRect(Math.round(pt.sx + 4), Math.round(cyPos - 5), 1.5, 8);
      }

      if (c.legendName) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(pt.sx - 3), Math.round(cyPos - 8 * sprScale * 0.7), 6, 2.5);
      }

      if (c.hp < c.maxHp * 0.9 && st.camZoom >= 1.2) {
        ctx.fillStyle = '#090c12';
        ctx.fillRect(Math.round(pt.sx - 6), Math.round(cyPos + 6), 12, 2);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(Math.round(pt.sx - 6), Math.round(cyPos + 6), Math.max(1, Math.round((c.hp / c.maxHp) * 12)), 2);
      }
    }

    // Combat Slash Arcs
    for (const sl of st.slashes) {
      const pt = this.engine.worldToScreen(sl.x, sl.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, sl.life / sl.maxLife);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = 2.2 * st.camZoom;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, 8 * st.camZoom, sl.angle - 0.9, sl.angle + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Parabolic Arrows, Fire-Arrows, Cannonballs, Lasers
    for (const pr of st.projectiles) {
      const p1 = this.engine.worldToScreen(pr.fromX, pr.fromY);
      const p2 = this.engine.worldToScreen(pr.toX, pr.toY);
      const px = p1.sx + (p2.sx - p1.sx) * pr.progress;
      const py = p1.sy + (p2.sy - p1.sy) * pr.progress - (pr.kind === 'laser' ? 0 : Math.sin(pr.progress * Math.PI) * 14 * st.camZoom);
      if (pr.kind === 'laser') {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(px, py);
        ctx.stroke();
      } else {
        ctx.fillStyle = pr.color;
        ctx.fillRect(Math.round(px - 2), Math.round(py - 2), 4, 4);
      }
    }

    // Sweeping Tsunami Waves
    for (const wv of st.tsunamis) {
      const wx = wv.originX + wv.dirX * wv.pos;
      const wy = wv.originY + wv.dirY * wv.pos;
      const pt = this.engine.worldToScreen(wx, wy);
      const perpX = -wv.dirY;
      const perpY = wv.dirX;
      const hw = (wv.width * 0.5) * pixScale;
      const step = Math.max(4, Math.round(5 * st.camZoom));
      const count = Math.max(4, Math.floor((hw * 2) / step));
      for (let i = 0; i <= count; i++) {
        const u = (i / count) * 2 - 1;
        const jag = Math.sin(i * 1.9 + t * 8) * 3 * st.camZoom;
        const sx = Math.round(pt.sx + perpX * u * hw + wv.dirX * jag);
        const sy = Math.round(pt.sy + perpY * u * hw + wv.dirY * jag);
        ctx.fillStyle = 'rgba(14,165,233,0.58)';
        ctx.fillRect(sx - Math.round(wv.dirX * step) - 2, sy - Math.round(wv.dirY * step) - 2, step + 2, step + 2);
        ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, Math.max(3, Math.round(step * 0.7)), Math.max(3, Math.round(step * 0.7)));
      }
    }

    // Orbs & Particles
    for (const o of st.orbs) {
      const pt = this.engine.worldToScreen(o.x, o.y);
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, Math.max(3, 3.6 * st.camZoom), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(pt.sx - 1), Math.round(pt.sy - 1), 2, 2);
    }

    for (const p of st.particles) {
      const pt = this.engine.worldToScreen(p.x, p.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, (1 - p.life / p.maxLife) * 20 * st.camZoom + 3, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        const sz = Math.max(2, p.size * st.camZoom * 0.8);
        ctx.fillRect(Math.round(pt.sx - sz / 2), Math.round(pt.sy - sz / 2), sz, sz);
      }
      ctx.restore();
    }

    // Clean Tribe / Biome Badges (ultra-concise!)
    const placedLabels: Rect[] = [];
    const overlapsAny = (r: Rect): boolean =>
      placedLabels.some((p) => r.x < p.x + p.width + 2 && r.x + r.width + 2 > p.x && r.y < p.y + p.height + 2 && r.y + r.height + 2 > p.y);
    const placeNonOverlapping = (r: Rect): Rect => {
      const out = { ...r };
      for (let tries = 0; tries < 5 && overlapsAny(out); tries++) out.y -= out.height + 3;
      placedLabels.push(out);
      return out;
    };

    for (const fac of actFacs) {
      if (!st.factionAlive[fac]) continue;
      const center = this.engine.terrain.factionCenters[fac];
      const pt = this.engine.worldToScreen(center.x, center.y - 18);
      if (!this.isMarkerVisible(pt.sx, pt.sy)) continue;

      const bio = getFactionBiomeStats(d, fac);
      const bCfg = BIOMES[bio.biome];
      const fName = mapCfg.factions.find((f) => f.id === fac)?.name ?? fac;
      const pop = st.citizens.filter((c) => c.faction === fac).length;
      const factionLabel = bio.fusion
        ? `${bio.fusion.icon}${bio.fusion.name} ${pop}`
        : `${bCfg.icon}${fName} ${pop}`;
      const following = d.followedFaction === fac;
      const label = following ? `★ ${factionLabel}` : factionLabel;

      ctx.font = 'bold 9px system-ui, sans-serif';
      const lw = Math.ceil(ctx.measureText(label).width) + 10;
      const pill: Rect = { x: Math.round(pt.sx - lw / 2), y: Math.round(pt.sy - 8), width: lw, height: 15 };
      placedLabels.push(pill);
      this.zones.factionBadges.push({ faction: fac, rect: { ...pill, y: pill.y - 4, height: pill.height + 8 } });
      const selected = st.inspectTarget?.kind === 'faction' && st.inspectTarget.faction === fac;
      drawGlassCard(
        ctx,
        pill,
        'rgba(8, 13, 24, 0.78)',
        following ? '#fde68a' : selected ? '#38bdf8' : bio.fusion ? '#fde047' : factionColor(fac),
      );
      ctx.fillStyle = bio.fusion ? '#fef08a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(label, pt.sx, pill.y + 11);
      ctx.textAlign = 'left';
    }

    // Concise Speech Bubbles (dedup nearby identical text + stack cleanly so none collide!)
    const shownBubbles: Array<{ text: string; sx: number; sy: number }> = [];
    for (const s of st.speechBubbles) {
      if (s.inScreenSpace) continue;
      if (st.camZoom < 1.25 && !s.danger) continue;
      const pt = this.engine.worldToScreen(s.x, s.y);
      if (shownBubbles.some((b) => b.text === s.text && Math.hypot(b.sx - pt.sx, b.sy - pt.sy) < 52)) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.life / 0.6);
      ctx.font = 'bold 9px system-ui, sans-serif';
      const bw = Math.ceil(ctx.measureText(s.text).width) + 10;
      const br = placeNonOverlapping({ x: Math.round(pt.sx - bw / 2), y: Math.round(pt.sy - 14), width: bw, height: 15 });
      shownBubbles.push({ text: s.text, sx: pt.sx, sy: br.y });
      drawGlassCard(ctx, br, s.danger ? 'rgba(69,10,26,0.9)' : 'rgba(10,16,30,0.88)', s.danger ? '#fb7185' : 'rgba(148,163,184,0.45)');
      ctx.fillStyle = s.danger ? '#fecdd3' : '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText(s.text, br.x + br.width / 2, br.y + 11);
      ctx.restore();
    }

    // World-space Floating Texts (avoid colliding with faction badges & speech bubbles!)
    for (const f of st.floatingTexts) {
      if (f.inScreenSpace) continue;
      const pt = this.engine.worldToScreen(f.x, f.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      const fw = Math.ceil(ctx.measureText(f.text).width) + 6;
      const fr = placeNonOverlapping({ x: Math.round(pt.sx - fw / 2), y: Math.round(pt.sy - 11), width: fw, height: 13 });
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(f.text, pt.sx + 1, fr.y + 11);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, pt.sx, fr.y + 10);
      ctx.restore();
    }

    // Weather Subtle Overlay + Decree God-Beam
    this.drawWeatherOverlay(ctx, cx, cy, r);
    if (st.decreeBeam) {
      const ratio = Math.max(0, st.decreeBeam.timer / st.decreeBeam.maxTimer);
      const beamW = 30 + (1 - ratio) * 44;
      ctx.save();
      ctx.fillStyle = st.decreeBeam.color;
      ctx.globalAlpha = Math.min(0.24, ratio * 0.35);
      ctx.fillRect(cx - beamW, cy - r, beamW * 2, r * 2);
      ctx.globalAlpha = Math.min(0.52, ratio * 0.72);
      ctx.fillRect(cx - beamW * 0.42, cy - r, beamW * 0.84, r * 2);
      ctx.restore();
    }

    // The combo banner sits below the status controls.
    if (st.comboBanner) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, st.comboBanner.timer * 1.4);
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      const cw = Math.min(r * 1.4, Math.ceil(ctx.measureText(st.comboBanner.text).width) + 20);
      const cr: Rect = { x: Math.round(cx - cw / 2), y: this.engine.dish.stageTop + 74, width: cw, height: 22 };
      drawGlassCard(ctx, cr, 'rgba(8,14,26,0.92)', st.comboBanner.color);
      ctx.fillStyle = st.comboBanner.color;
      ctx.textAlign = 'center';
      ctx.fillText(st.comboBanner.text, cx, cr.y + 15, cw - 12);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawWeatherOverlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    const st = this.engine.state;
    const t = this.animTime;
    if (st.weather === 'aurora') {
      ctx.fillStyle = 'rgba(74,222,128,0.10)';
      ctx.fillRect(cx - r, cy - r, r * 2, r);
      ctx.fillStyle = 'rgba(56,189,248,0.09)';
      ctx.fillRect(cx - r, cy - r * 0.4, r * 2, r * 1.4);
    } else if (st.weather === 'blizzard' || st.season === 'winter') {
      ctx.fillStyle = 'rgba(224,242,254,0.65)';
      for (let i = 0; i < 20; i++) {
        const sx = cx - r + ((i * 53 + t * 28) % (r * 2));
        const sy = cy - r + ((i * 37 + t * 44) % (r * 2));
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    }
  }

  private drawEraserTrail(ctx: CanvasRenderingContext2D): void {
    const pts = this.engine.state.eraserTrail;
    if (pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.78)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.stroke();
    ctx.restore();
  }

  private drawRebellionEntities(ctx: CanvasRenderingContext2D, _w: number, _bottomY: number): void {
    const st = this.engine.state;
    for (const u of st.ufos) {
      drawSprite(ctx, 'ufo', EXTRA_SPRITES.ufo, u.screenX, u.screenY, 2.5, true);
      ctx.fillStyle = '#090c12';
      ctx.fillRect(u.screenX - 14, u.screenY - 18, 28, 3.5);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(u.screenX - 14, u.screenY - 18, Math.max(1, Math.round((u.hp / u.maxHp) * 28)), 3.5);
    }
  }

  private drawScreenSpacePopups(ctx: CanvasRenderingContext2D): void {
    for (const f of this.engine.state.floatingTexts) {
      if (!f.inScreenSpace) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  private drawMcToasts(ctx: CanvasRenderingContext2D, w: number, startY: number, limit: number): void {
    const toasts = this.engine.state.toasts;
    let ty = startY;
    for (let i = 0; i < Math.min(limit, toasts.length); i++) {
      const t = toasts[i];
      const tw = Math.min(w - 36, 260);
      const r: Rect = { x: Math.floor((w - tw) / 2), y: ty, width: tw, height: t.subtitle ? 38 : 26 };
      const bd = t.isChallenge ? '#e879f9' : t.tone === 'good' ? '#4ade80' : t.tone === 'danger' ? '#fb7185' : '#38bdf8';
      drawGlassCard(ctx, r, 'rgba(10, 16, 30, 0.94)', bd);
      if (t.iconKey) {
        drawSprite(ctx, `tst_${t.iconKey}`, spriteForAchievementIcon(t.iconKey), r.x + 16, r.y + r.height / 2, 1.8, true);
      }
      const tx = t.iconKey ? r.x + 30 : r.x + 12;
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(t.text, tx, r.y + (t.subtitle ? 15 : 17), r.width - (tx - r.x) - 8);
      if (t.subtitle) {
        ctx.font = '9px system-ui, sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText(t.subtitle, tx, r.y + 30, r.width - (tx - r.x) - 8);
      }
      ty += r.height + 5;
    }
  }

  private drawWorldOpportunities(ctx: CanvasRenderingContext2D): void {
    this.zones.prayerBtn = EMPTY_RECT;
    this.zones.legacyBtn = EMPTY_RECT;
    this.zones.pactOpportunityBtn = EMPTY_RECT;
    const st = this.engine.state;
    if (st.tutorialStep > 0 || this.engine.expeditionTargeting || this.isOverlayBlockingDish()) return;

    const site = this.engine.visibleLegacySite;
    if (site) {
      const point = this.engine.worldToScreen(site.x, site.y);
      if (this.isMarkerVisible(point.sx, point.sy)) {
        drawSprite(ctx, 'legacy_ruins', BUILDING_SPRITES.totem, point.sx, point.sy, 1.75, true);
        this.zones.legacyBtn = this.drawWorldOpportunityLabel(ctx, point.sx, point.sy + 17, '探索前代遗址', '#c4b5fd');
      }
    }

    const prayer = this.engine.activeDish().prayer;
    if (!prayer) {
      const faction = this.engine.quietPactFaction;
      if (!faction || (st.selectedDropper && st.selectedDropper !== 'olive_pact')) return;
      const center = this.engine.terrain.factionCenters[faction];
      const point = this.engine.worldToScreen(center.x, center.y);
      if (!this.isMarkerVisible(point.sx, point.sy)) return;
      const aiming = st.selectedDropper === 'olive_pact';
      if (aiming) this.drawOpportunityRing(ctx, point.sx, point.sy, '#86efac');
      const rect = this.drawWorldOpportunityLabel(ctx, point.sx, point.sy + 22, aiming ? '点圈内缔盟' : '试试用圣约缔盟', '#86efac');
      if (!aiming) this.zones.pactOpportunityBtn = rect;
      return;
    }
    const point = this.engine.worldToScreen(prayer.x, prayer.y);
    if (!this.isMarkerVisible(point.sx, point.sy)) return;
    const aiming = st.selectedDropper === 'rain_grain';
    const color = aiming ? '#7dd3fc' : '#fde68a';
    this.drawOpportunityRing(ctx, point.sx, point.sy, color);
    const action = prayer.kind === 'fire' ? '求雨' : '求粮';
    const name = getFactionName(st.mapId, prayer.faction);
    const rect = this.drawWorldOpportunityLabel(ctx, point.sx, point.sy - 46, aiming ? '点圈内降雨' : `${name} · ${action}`, color);
    if (!aiming) this.zones.prayerBtn = rect;
  }

  private drawOpportunityRing(ctx: CanvasRenderingContext2D, sx: number, sy: number, color: string): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, 15 + Math.sin(this.animTime * 5) * 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }

  private isMarkerVisible(sx: number, sy: number): boolean {
    const { viewWidth, stageTop, stageBottom } = this.engine.dish;
    return sx >= 0 && sx <= viewWidth && sy >= stageTop && sy <= stageBottom;
  }

  private drawWorldOpportunityLabel(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    label: string,
    color: string,
  ): Rect {
    ctx.save();
    ctx.font = 'bold 11px system-ui, sans-serif';
    const width = Math.ceil(ctx.measureText(label).width) + 20;
    const x = Math.max(8, Math.min(this.engine.dish.viewWidth - width - 8, sx - width / 2));
    const rect: Rect = { x, y, width, height: 26 };
    drawGlassCard(ctx, rect, '#111827', color);
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(label, x + width / 2, y + 17);
    ctx.restore();
    return rect;
  }

  private drawOpeningRescueMarker(ctx: CanvasRenderingContext2D): void {
    const site = this.engine.openingRescueSite;
    const st = this.engine.state;
    if (!site || st.tutorialStep > 3 || st.activeDrawer !== 'none') return;
    const { sx, sy } = this.engine.worldToScreen(site.x, site.y);
    const { radius } = this.engine.dish;
    if (!this.isMarkerVisible(sx, sy)) return;

    const awaitingRain = st.tutorialStep === 1;
    const aiming = awaitingRain && st.selectedDropper === 'rain_grain';
    const color = aiming ? '#7dd3fc' : awaitingRain ? '#fdba74' : '#86efac';
    const ring = aiming
      ? TUTORIAL_RESCUE_RADIUS * radius * st.camZoom / WORLD_RADIUS
      : 16 + Math.sin(this.animTime * 5) * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, ring, 0, Math.PI * 2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    const label: Rect = { x: sx - 32, y: sy + ring + 4, width: 64, height: 20 };
    drawGlassCard(ctx, label, '#0f172a', color);
    ctx.fillStyle = color;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(awaitingRain ? (aiming ? '点此降雨' : '右岸山火') : '农田重生', sx, label.y + 14);
    ctx.restore();
  }

  private drawTutorialOverlay(ctx: CanvasRenderingContext2D, w: number, stageTop: number): void {
    const st = this.engine.state;
    const step = st.tutorialStep;
    const pulse = Math.sin(this.animTime * 6) * 0.5 + 0.5;

    const stepsMeta: Record<number, { title: string; body: string; cta: string | null }> = {
      1: {
        title: '1/4 · 播撒生灵',
        body: '点左下【💧神迹】选【生灵】，再点陆地播撒新族人。',
        cta: '下一步 ▸',
      },
      2: {
        title: '2/4 · 甘霖丰产',
        body: '打开【💧神迹】选【甘霖】滴在陆地，补粮并培育农田。',
        cta: '下一步 ▸',
      },
      3: {
        title: '3/4 · 缩放漫游与群系互动',
        body: '点右侧【+】或双指/滚轮放大世界，点击部落或拖小人跨群系！',
        cta: '我懂了 ▸',
      },
      4: {
        title: '4/4 · 五大自然群系 & 结盟合流',
        body: '高山/密林/平原/荒漠/极地各有战袍与性格；异系结盟后可融汇双方优点！',
        cta: '领 ★30 启程 ▸',
      },
    };
    if (this.engine.openingRescueSite) {
      stepsMeta[1] = {
        title: '1/4 · 右岸起火了',
        body: st.selectedDropper === 'rain_grain'
          ? '点蓝圈内的农田，让甘霖浇灭山火。'
          : '熔炉右岸的农田着火了。打开【神迹】，选【甘霖】救火。',
        cta: null,
      };
      stepsMeta[2] = {
        title: '2/4 · 救回了农田',
        body: '火灭了，农田恢复了。选【神迹】里的【生灵】，给村子添两位新村民。',
        cta: '下一步 ▸',
      };
      stepsMeta[3] = {
        title: '3/4 · 看看村民',
        body: '点右侧【+】放大村落。你也可以点小人看看他在忙什么。',
        cta: '下一步 ▸',
      };
      stepsMeta[4] = {
        title: '4/4 · 两岸的未来',
        body: '一场雨救下了右岸。接下来，试试用【圣约】让两个部落结盟。',
        cta: '领 ★30 启程 ▸',
      };
    }
    const meta = stepsMeta[step] ?? stepsMeta[4];

    // Non-blocking compact card near top of stage (keeps bottom tabs & center dish fully accessible!)
    const cw = Math.min(w - 24, 344);
    const ch = 84;
    const box: Rect = { x: Math.floor((w - cw) / 2), y: stageTop + 30, width: cw, height: ch };
    drawGlassPanel(ctx, box, '#38bdf8', 'rgba(9, 15, 29, 0.94)');

    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(meta.title, box.x + 12, box.y + 19);

    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    drawWrappedText(ctx, meta.body, box.x + 12, box.y + 36, box.width - 24, 14, 2);

    const skipR: Rect = { x: box.x + 12, y: box.y + ch - 28, width: 64, height: 22 };
    const nextR: Rect = { x: box.x + box.width - 106, y: box.y + ch - 28, width: 94, height: 22 };
    this.zones.tutSkipBtn = skipR;
    this.zones.tutNextBtn = meta.cta ? nextR : { ...EMPTY_RECT };

    drawGlassCard(ctx, skipR, 'rgba(30,41,59,0.85)', 'rgba(100,116,139,0.5)');
    ctx.font = 'bold 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('跳过引导', skipR.x + 32, skipR.y + 14.5);

    if (meta.cta) {
      drawGlassCard(ctx, nextR, 'rgba(14,116,144,0.65)', '#38bdf8');
      ctx.fillStyle = '#f0f9ff';
      ctx.fillText(meta.cta, nextR.x + 47, nextR.y + 14.5);
    }
    ctx.textAlign = 'left';

    // Pulse highlight ring on the relevant UI button!
    const tutorialDropper = this.engine.tutorialDropper;
    if (tutorialDropper) {
      const highlight = st.activeDrawer === 'miracles'
        ? this.zones.drawer.miracleCards.find((card) => card.id === tutorialDropper)?.rect
        : st.activeDrawer === 'none' && st.selectedDropper !== tutorialDropper
          ? this.zones.bottomTabs[0]?.rect
          : null;
      if (highlight) {
        ctx.save();
        ctx.strokeStyle = `rgba(253,224,71,${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(highlight.x - 2, highlight.y - 2, highlight.width + 4, highlight.height + 4);
        ctx.restore();
      }
    } else if (step === 3) {
      const zBtn = this.zones.zoomInBtn;
      ctx.save();
      ctx.strokeStyle = `rgba(56,189,248,${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(zBtn.x - 2, zBtn.y - 2, zBtn.width + 4, zBtn.height + 4);
      ctx.restore();
    }
  }
}
