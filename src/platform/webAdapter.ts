import type {
  CanvasSurface,
  PinchHandler,
  PlatformAdapter,
  PointerData,
  PointerHandler,
  Rect,
  ResizeHandler,
  SafeAreaInsets,
  Size,
  ViewportMetrics,
  WheelHandler,
} from './adapter';

interface PointerTrack {
  startX: number;
  startY: number;
  prevX: number;
  prevY: number;
  x: number;
  y: number;
  down: boolean;
  pointerType?: string;
}

const MOBILE_BREAKPOINT = 560;
const STAGE_MAX_WIDTH = 412;
const STAGE_MAX_HEIGHT = 860;
const STAGE_RATIO = 9 / 19.5;
const CAPSULE_WIDTH = 88;
const CAPSULE_HEIGHT = 32;
const CAPSULE_RIGHT_MARGIN = 12;
const CAPSULE_TOP_OFFSET = 6;

export class WebPlatformAdapter implements PlatformAdapter {
  private readonly canvas: HTMLCanvasElement;
  private logicalWidth = 0;
  private logicalHeight = 0;
  private dpr = 1;
  private safeArea: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  private readonly pointers = new Map<number, PointerTrack>();
  private readonly downHandlers = new Set<PointerHandler>();
  private readonly moveHandlers = new Set<PointerHandler>();
  private readonly upHandlers = new Set<PointerHandler>();
  private readonly wheelHandlers = new Set<WheelHandler>();
  private readonly pinchHandlers = new Set<PinchHandler>();
  private readonly resizeHandlers = new Set<ResizeHandler>();
  private lastPinchDist = 0;
  private disposed = false;

  private readonly handleWindowResize = (): void => {
    if (!this.disposed) this.layout();
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    const pos = this.clientToLogical(event.clientX, event.clientY);
    if (!pos) return;
    const track: PointerTrack = {
      startX: pos.x,
      startY: pos.y,
      prevX: pos.x,
      prevY: pos.y,
      x: pos.x,
      y: pos.y,
      down: true,
      pointerType: event.pointerType,
    };
    this.pointers.set(event.pointerId, track);
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // 某些浏览器或合成事件不支持指针捕获，忽略即可。
    }
    if (this.activeDownPointers().length >= 2) {
      this.lastPinchDist = this.measurePinchDist();
      return;
    }
    this.emitPointer(this.downHandlers, event.pointerId, track);
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const pos = this.clientToLogical(event.clientX, event.clientY);
    if (!pos) return;
    const existing = this.pointers.get(event.pointerId);
    if (!existing) {
      if (event.pointerType !== 'mouse') return;
      const hover: PointerTrack = {
        startX: pos.x,
        startY: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        x: pos.x,
        y: pos.y,
        down: false,
        pointerType: event.pointerType,
      };
      this.emitPointer(this.moveHandlers, event.pointerId, hover);
      return;
    }
    existing.prevX = existing.x;
    existing.prevY = existing.y;
    existing.x = pos.x;
    existing.y = pos.y;
    const active = this.activeDownPointers();
    if (active.length >= 2) {
      const dist = this.measurePinchDist();
      if (this.lastPinchDist > 8 && dist > 8) {
        const factor = dist / this.lastPinchDist;
        const cx = (active[0].x + active[1].x) * 0.5;
        const cy = (active[0].y + active[1].y) * 0.5;
        this.pinchHandlers.forEach((h) => h(factor, cx, cy));
      }
      this.lastPinchDist = dist;
      return;
    }
    this.emitPointer(this.moveHandlers, event.pointerId, existing);
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const track = this.pointers.get(event.pointerId);
    if (!track) return;
    const pos = this.clientToLogical(event.clientX, event.clientY);
    if (pos) {
      track.prevX = track.x;
      track.prevY = track.y;
      track.x = pos.x;
      track.y = pos.y;
    }
    track.down = false;
    this.emitPointer(this.upHandlers, event.pointerId, track);
    this.pointers.delete(event.pointerId);
    if (this.activeDownPointers().length < 2) {
      this.lastPinchDist = 0;
    }
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    const pos = this.clientToLogical(event.clientX, event.clientY);
    if (!pos) return;
    event.preventDefault();
    this.wheelHandlers.forEach((h) => h(event.deltaY, pos.x, pos.y));
  };

  private activeDownPointers(): PointerTrack[] {
    const out: PointerTrack[] = [];
    this.pointers.forEach((t) => {
      if (t.down) out.push(t);
    });
    return out;
  }

  private measurePinchDist(): number {
    const a = this.activeDownPointers();
    if (a.length < 2) return 0;
    return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.style.touchAction = 'none';
    window.addEventListener('resize', this.handleWindowResize);
    window.addEventListener('orientationchange', this.handleWindowResize);
    window.visualViewport?.addEventListener('resize', this.handleWindowResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.layout();
  }

  getCanvas(): CanvasSurface {
    return this.canvas;
  }

  getLogicalSize(): Size {
    return { width: this.logicalWidth, height: this.logicalHeight };
  }

  getDpr(): number {
    return this.dpr;
  }

  getSafeArea(): SafeAreaInsets {
    return { ...this.safeArea };
  }

  /**
   * 抖音右上角原生胶囊的安全避让区域（画布逻辑坐标）。
   * 桌面端同样模拟该矩形，保证 Canvas HUD 与真机布局一致。
   */
  getCapsuleRect(): Rect {
    return {
      x: Math.max(0, this.logicalWidth - CAPSULE_RIGHT_MARGIN - CAPSULE_WIDTH),
      y: Math.max(0, this.safeArea.top + CAPSULE_TOP_OFFSET),
      width: CAPSULE_WIDTH,
      height: CAPSULE_HEIGHT,
    };
  }

  onPointerDown(handler: PointerHandler): () => void {
    this.downHandlers.add(handler);
    return () => {
      this.downHandlers.delete(handler);
    };
  }

  onPointerMove(handler: PointerHandler): () => void {
    this.moveHandlers.add(handler);
    return () => {
      this.moveHandlers.delete(handler);
    };
  }

  onPointerUp(handler: PointerHandler): () => void {
    this.upHandlers.add(handler);
    return () => {
      this.upHandlers.delete(handler);
    };
  }

  onWheel(handler: WheelHandler): () => void {
    this.wheelHandlers.add(handler);
    return () => {
      this.wheelHandlers.delete(handler);
    };
  }

  onPinch(handler: PinchHandler): () => void {
    this.pinchHandlers.add(handler);
    return () => {
      this.pinchHandlers.delete(handler);
    };
  }

  onResize(handler: ResizeHandler): () => void {
    this.resizeHandlers.add(handler);
    return () => {
      this.resizeHandlers.delete(handler);
    };
  }

  loadStorage<T>(key: string, fallback: T): T {
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null || raw === '') return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  saveStorage<T>(key: string, value: T): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 隐私模式或配额已满时静默失败，不影响游戏主循环。
    }
  }

  vibrateLight(): void {
    try {
      const nav = navigator as Navigator & {
        vibrate?: (pattern: number | number[]) => boolean;
      };
      nav.vibrate?.(12);
    } catch {
      // 桌面浏览器/无振动设备直接忽略。
    }
  }

  getPlatformName(): string {
    return 'web';
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('resize', this.handleWindowResize);
    window.removeEventListener('orientationchange', this.handleWindowResize);
    window.visualViewport?.removeEventListener('resize', this.handleWindowResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.pointers.clear();
    this.downHandlers.clear();
    this.moveHandlers.clear();
    this.upHandlers.clear();
    this.wheelHandlers.clear();
    this.pinchHandlers.clear();
    this.resizeHandlers.clear();
  }

  private layout(): void {
    const winW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 360);
    const winH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 640);
    const narrow = winW < MOBILE_BREAKPOINT;

    let stageW: number;
    let stageH: number;
    let left: number;
    let top: number;

    if (narrow) {
      stageW = winW;
      stageH = winH;
      left = 0;
      top = 0;
      this.safeArea = this.readCssSafeArea();
    } else {
      const pad = 16;
      const maxW = Math.min(STAGE_MAX_WIDTH, Math.max(240, winW - pad * 2));
      const maxH = Math.min(STAGE_MAX_HEIGHT, Math.max(420, winH - pad * 2));
      let w = maxW;
      let h = w / STAGE_RATIO;
      if (h > maxH) {
        h = maxH;
        w = h * STAGE_RATIO;
      }
      stageW = Math.round(w);
      stageH = Math.round(h);
      left = Math.round((winW - stageW) / 2);
      top = Math.round((winH - stageH) / 2);
      this.safeArea = { top: 0, right: 0, bottom: 0, left: 0 };
    }

    this.logicalWidth = stageW;
    this.logicalHeight = stageH;
    this.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));

    this.canvas.style.position = 'fixed';
    this.canvas.style.display = 'block';
    this.canvas.style.left = `${left}px`;
    this.canvas.style.top = `${top}px`;
    this.canvas.style.width = `${stageW}px`;
    this.canvas.style.height = `${stageH}px`;
    this.canvas.style.touchAction = 'none';
    this.canvas.style.borderRadius = narrow ? '0px' : '26px';
    this.canvas.style.boxShadow = narrow ? 'none' : '0 24px 80px rgba(0, 0, 0, 0.55)';

    const backingW = Math.max(1, Math.round(stageW * this.dpr));
    const backingH = Math.max(1, Math.round(stageH * this.dpr));
    if (this.canvas.width !== backingW) this.canvas.width = backingW;
    if (this.canvas.height !== backingH) this.canvas.height = backingH;

    const metrics: ViewportMetrics = {
      width: this.logicalWidth,
      height: this.logicalHeight,
      dpr: this.dpr,
    };
    this.resizeHandlers.forEach((handler) => handler(metrics));
  }

  private readCssSafeArea(): SafeAreaInsets {
    if (typeof document === 'undefined' || !document.body) {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.top = '0';
    probe.style.left = '0';
    probe.style.width = '0';
    probe.style.height = '0';
    probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
    probe.style.paddingRight = 'env(safe-area-inset-right, 0px)';
    probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
    probe.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
    document.body.appendChild(probe);
    const computed = window.getComputedStyle(probe);
    const read = (value: string): number => {
      const parsed = parseFloat(value);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    };
    const insets: SafeAreaInsets = {
      top: read(computed.paddingTop),
      right: read(computed.paddingRight),
      bottom: read(computed.paddingBottom),
      left: read(computed.paddingLeft),
    };
    probe.remove();
    return insets;
  }

  private clientToLogical(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const scaleX = this.logicalWidth / rect.width;
    const scaleY = this.logicalHeight / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  private emitPointer(handlers: Set<PointerHandler>, id: number, track: PointerTrack): void {
    const data: PointerData = {
      id,
      x: track.x,
      y: track.y,
      prevX: track.prevX,
      prevY: track.prevY,
      startX: track.startX,
      startY: track.startY,
      isDown: track.down,
      pointerType: track.pointerType,
    };
    handlers.forEach((handler) => handler(data));
  }
}
