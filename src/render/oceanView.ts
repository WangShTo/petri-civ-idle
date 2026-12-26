import { nightAt } from '../core/acts';
import type { GameEngine } from '../core/engine';
import { expeditionPosition, SEA_REGIONS } from '../core/ocean';
import { WORLD_HALF, WORLD_RADIUS } from '../core/terrain';
import type { ChartedRoute } from '../core/types';

function noise(x: number, y: number): number {
  const value = Math.sin(x * 91.27 + y * 54.83) * 43758.5453;
  return value - Math.floor(value);
}

export class OceanView {
  private readonly fog = document.createElement('canvas');
  private readonly puff = document.createElement('canvas');
  private readonly seaBg = document.createElement('canvas');
  private readonly holeStamp = document.createElement('canvas');

  constructor() {
    this.puff.width = 128;
    this.puff.height = 78;
    const ctx = this.puff.getContext('2d');
    if (ctx) {
      ctx.scale(1.62, 1);
      const cloud = ctx.createRadialGradient(39, 38, 4, 39, 38, 38);
      cloud.addColorStop(0, 'rgba(234,244,249,0.94)');
      cloud.addColorStop(0.55, 'rgba(200,220,234,0.7)');
      cloud.addColorStop(1, 'rgba(148,180,204,0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(0, 0, 79, 78);
    }

    this.seaBg.width = 2;
    this.seaBg.height = 256;
    const sctx = this.seaBg.getContext('2d');
    if (sctx) {
      const fill = sctx.createLinearGradient(0, 0, 0, 256);
      fill.addColorStop(0, '#0c304c');
      fill.addColorStop(0.56, '#164d67');
      fill.addColorStop(1, '#10364f');
      sctx.fillStyle = fill;
      sctx.fillRect(0, 0, 2, 256);
    }

    this.holeStamp.width = 128;
    this.holeStamp.height = 128;
    const hctx = this.holeStamp.getContext('2d');
    if (hctx) {
      const hole = hctx.createRadialGradient(64, 64, 41, 64, 64, 64);
      hole.addColorStop(0, '#000');
      hole.addColorStop(1, 'rgba(0,0,0,0)');
      hctx.fillStyle = hole;
      hctx.fillRect(0, 0, 128, 128);
    }
  }

  drawSea(ctx: CanvasRenderingContext2D, engine: GameEngine, time: number): void {
    const { viewWidth, stageTop, stageBottom } = engine.dish;
    const topLeft = engine.screenToWorld(0, stageTop);
    const bottomRight = engine.screenToWorld(viewWidth, stageBottom);
    ctx.drawImage(this.seaBg, 0, stageTop, viewWidth, Math.max(1, stageBottom - stageTop));
    const night = nightAt(engine.activeDish().timeSec);
    ctx.fillStyle = `rgba(7,15,37,${night * 0.62})`;
    ctx.fillRect(0, stageTop, viewWidth, stageBottom - stageTop);
    ctx.strokeStyle = 'rgba(152,221,229,0.17)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(topLeft.wx / 32); x <= Math.ceil(bottomRight.wx / 32); x++) {
      for (let y = Math.floor(topLeft.wy / 28); y <= Math.ceil(bottomRight.wy / 28); y++) {
        const drift = Math.sin(time * 1.1 + x * 0.7 + y * 1.3) * 2;
        const p = engine.worldToScreen(x * 32 + noise(x, y) * 19, y * 28 + noise(y, x + 17) * 16);
        ctx.moveTo(p.sx, p.sy);
        ctx.quadraticCurveTo(p.sx + 4, p.sy - 2 + drift * 0.35, p.sx + 11, p.sy);
      }
    }
    ctx.stroke();
    for (const route of engine.activeDish().chartedRoutes) {
      const region = SEA_REGIONS[route.region];
      const point = engine.worldToScreen(region.x, region.y);
      this.drawIsland(ctx, point.sx, point.sy, region.color, engine.dish.radius * engine.state.camZoom / WORLD_RADIUS);
    }
  }

  drawFog(ctx: CanvasRenderingContext2D, engine: GameEngine, time: number): void {
    const { viewWidth: width, stageTop, stageBottom, radius } = engine.dish;
    const height = stageBottom - stageTop;
    if (height <= 0) return;
    const fogWidth = Math.max(1, Math.ceil(width * 0.65));
    const fogHeight = Math.max(1, Math.ceil(height * 0.65));
    if (this.fog.width !== fogWidth || this.fog.height !== fogHeight) {
      this.fog.width = fogWidth;
      this.fog.height = fogHeight;
    }
    const mask = this.fog.getContext('2d');
    if (!mask) return;
    const sx = fogWidth / width;
    const sy = fogHeight / height;
    mask.setTransform(sx, 0, 0, sy, 0, 0);
    mask.clearRect(0, 0, width, height);
    mask.globalCompositeOperation = 'source-over';
    mask.fillStyle = 'rgba(119,153,179,0.95)';
    mask.fillRect(0, 0, width, height);
    const start = engine.screenToWorld(0, stageTop);
    const end = engine.screenToWorld(width, stageBottom);
    const scale = radius * engine.state.camZoom / WORLD_RADIUS;
    // Cloud banks drift in world coordinates, so moving the camera does not move the fog with it.
    for (let x = Math.floor(start.wx / 85) - 1; x <= Math.ceil(end.wx / 85) + 1; x++) {
      for (let y = Math.floor(start.wy / 57) - 1; y <= Math.ceil(end.wy / 57) + 1; y++) {
        const phase = noise(x + 41, y);
        const p = engine.worldToScreen(x * 85 + Math.sin(time * 0.26 + phase * 6) * 13, y * 57 + phase * 31);
        const w = (121 + phase * 65) * scale;
        const h = (64 + phase * 37) * scale;
        mask.globalAlpha = 0.65 + phase * 0.3;
        mask.drawImage(this.puff, p.sx - w / 2, p.sy - stageTop - h / 2, w, h);
      }
    }
    mask.globalAlpha = 1;
    const night = nightAt(engine.activeDish().timeSec);
    mask.fillStyle = `rgba(17,28,59,${night * 0.64})`;
    mask.fillRect(0, 0, width, height);
    mask.globalCompositeOperation = 'destination-out';
    const clear = (x: number, y: number, size: number) => {
      const p = engine.worldToScreen(x, y);
      const px = p.sx;
      const py = p.sy - stageTop;
      const r = size * scale;
      if (px + r < 0 || px - r > width || py + r < 0 || py - r > height) return;
      mask.drawImage(this.holeStamp, px - r, py - r, r * 2, r * 2);
    };
    clear(WORLD_HALF, WORLD_HALF, 148);
    clear(80, 117, 88);
    clear(233, 191, 88);
    clear(144, 248, 83);
    clear(175, 75, 80);
    const revealRoute = (route: ChartedRoute, progress: number) => {
      const region = SEA_REGIONS[route.region];
      const steps = Math.max(1, Math.ceil(Math.hypot(region.x - route.startX, region.y - route.startY) * progress / 34));
      for (let i = 0; i <= steps; i++) {
        const p = expeditionPosition(route, progress * i / steps);
        clear(p.x, p.y, 59);
      }
    };
    const dish = engine.activeDish();
    for (const route of dish.chartedRoutes) {
      revealRoute(route, 1);
      const region = SEA_REGIONS[route.region];
      clear(region.x, region.y, 93);
    }
    if (dish.expedition) revealRoute(dish.expedition, dish.expedition.progress);
    mask.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fog, 0, stageTop, width, height);
    ctx.restore();
  }

  drawExploration(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const dish = engine.activeDish();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    for (const route of dish.chartedRoutes) {
      const region = SEA_REGIONS[route.region];
      const pt = engine.worldToScreen(region.x, region.y);
      ctx.fillText(region.name, pt.sx, pt.sy + 34);
    }
    if (dish.expedition) {
      const route = dish.expedition;
      const pos = expeditionPosition(route, route.progress);
      const point = engine.worldToScreen(pos.x, pos.y);
      const behind = expeditionPosition(route, Math.max(0, route.progress - 0.08));
      const tail = engine.worldToScreen(behind.x, behind.y);
      ctx.strokeStyle = '#c9edf1';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(tail.sx, tail.sy);
      ctx.lineTo(point.sx, point.sy);
      ctx.stroke();
      ctx.fillStyle = '#583620';
      ctx.fillRect(point.sx - 9, point.sy + 2, 18, 5);
      ctx.fillStyle = '#fff2ce';
      ctx.fillRect(point.sx - 6, point.sy - 8, 5, 10);
      ctx.fillRect(point.sx + 1, point.sy - 12, 7, 14);
      ctx.fillText('远征船', point.sx, point.sy - 18);
    }
    ctx.restore();
  }

  private drawIsland(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, scale: number): void {
    for (let row = -9; row <= 9; row++) {
      for (let col = -13; col <= 13; col++) {
        const height = 1 - Math.hypot(col / 13, row / 9) + (noise(col, row) - 0.5) * 0.23;
        if (height < 0) continue;
        ctx.fillStyle = height < 0.12 ? '#60aeb0' : height < 0.25 ? '#d8c59b' : height < 0.73 ? color : '#f2eee1';
        const pixel = 2.3 * scale;
        ctx.fillRect(Math.floor(x + col * pixel), Math.floor(y + row * pixel), Math.ceil(pixel), Math.ceil(pixel));
      }
    }
  }
}
