import type {
  CanvasSurface,
  PlatformAdapter,
  PointerData,
  PointerHandler,
  Rect,
  ResizeHandler,
  SafeAreaInsets,
  Size,
  ViewportMetrics,
} from './adapter';

interface DouyinTouch {
  identifier?: number;
  clientX?: number;
  clientY?: number;
  pageX?: number;
  pageY?: number;
  x?: number;
  y?: number;
}

interface DouyinTouchEvent {
  touches?: DouyinTouch[];
  changedTouches?: DouyinTouch[];
}

interface DouyinCanvas {
  width: number;
  height: number;
  getContext(contextId: string, options?: unknown): unknown;
}

interface DouyinMenuButtonRect {
  left: number;
  top: number;
  right?: number;
  bottom?: number;
  width: number;
  height: number;
}

interface DouyinSafeArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width?: number;
  height?: number;
}

interface DouyinSystemInfo {
  windowWidth: number;
  windowHeight: number;
  pixelRatio?: number;
  statusBarHeight?: number;
  safeArea?: DouyinSafeArea;
}

export interface DouyinTt {
  createCanvas(): DouyinCanvas;
  getSystemInfoSync(): DouyinSystemInfo;
  getMenuButtonBoundingClientRect(): DouyinMenuButtonRect;
  onTouchStart(handler: (event: DouyinTouchEvent) => void): void;
  onHide?(handler: () => void): void;
  onTouchMove(handler: (event: DouyinTouchEvent) => void): void;
  onTouchEnd(handler: (event: DouyinTouchEvent) => void): void;
  onTouchCancel?(handler: (event: DouyinTouchEvent) => void): void;
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;
  vibrateShort?(options?: { type?: 'light' | 'medium' | 'heavy' }): void;
  onWindowResize?(handler: () => void): void;
  offWindowResize?(handler: () => void): void;
}

declare global {
  // 抖音小游戏运行时注入的全局对象；Web 环境可能不存在。
  var tt: DouyinTt | undefined;
}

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

const CAPSULE_WIDTH = 88;
const CAPSULE_HEIGHT = 32;
const CAPSULE_RIGHT_MARGIN = 12;
const CAPSULE_TOP_OFFSET = 6;

/**
 * 抖音小游戏平台适配器骨架，直接引用 globalThis.tt。
 * 真机接入时只需在 main.ts 根据环境选择 DouyinPlatformAdapter 即可。
 */
export class DouyinPlatformAdapter implements PlatformAdapter {
  private readonly tt: DouyinTt;
  private readonly canvas: DouyinCanvas;
  private systemInfo: DouyinSystemInfo;
  private logicalWidth = 0;
  private logicalHeight = 0;
  private dpr = 1;
  private readonly pointers = new Map<number, PointerTrack>();
  private readonly downHandlers = new Set<PointerHandler>();
  private readonly moveHandlers = new Set<PointerHandler>();
  private readonly upHandlers = new Set<PointerHandler>();
  private readonly resizeHandlers = new Set<ResizeHandler>();
  private readonly handleWindowResize = (): void => {
    try {
      this.systemInfo = this.tt.getSystemInfoSync();
      this.applyCanvasSize();
      this.emitResize();
    } catch {
      // 忽略窗口尺寸读取失败，保留上一次尺寸。
    }
  };

  static isSupported(): boolean {
    return typeof globalThis !== 'undefined' && !!globalThis.tt;
  }

  constructor() {
    const runtime = globalThis.tt;
    if (!runtime) {
      throw new Error('DouyinPlatformAdapter: globalThis.tt 不存在，请在抖音小游戏环境中实例化。');
    }
    this.tt = runtime;
    this.canvas = runtime.createCanvas();
    this.systemInfo = runtime.getSystemInfoSync();
    this.applyCanvasSize();

    this.tt.onTouchStart((event) => this.handleTouchStart(event));
    this.tt.onTouchMove((event) => this.handleTouchMove(event));
    this.tt.onTouchEnd((event) => this.handleTouchEnd(event));
    this.tt.onTouchCancel?.((event) => this.handleTouchEnd(event));
    this.tt.onWindowResize?.(this.handleWindowResize);
  }

  getCanvas(): CanvasSurface {
    return this.canvas as unknown as CanvasSurface;
  }

  getLogicalSize(): Size {
    return { width: this.logicalWidth, height: this.logicalHeight };
  }

  getDpr(): number {
    return this.dpr;
  }

  getSafeArea(): SafeAreaInsets {
    const info = this.systemInfo;
    const safe = info.safeArea;
    if (safe) {
      return {
        top: Math.max(0, safe.top),
        right: Math.max(0, info.windowWidth - safe.right),
        bottom: Math.max(0, info.windowHeight - safe.bottom),
        left: Math.max(0, safe.left),
      };
    }
    return {
      top: Math.max(0, info.statusBarHeight ?? 0),
      right: 0,
      bottom: 0,
      left: 0,
    };
  }

  /**
   * 抖音右上角原生胶囊按钮矩形（与画布逻辑坐标一致）。
   */
  getCapsuleRect(): Rect {
    try {
      const rect = this.tt.getMenuButtonBoundingClientRect();
      return {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      };
    } catch {
      const safe = this.getSafeArea();
      return {
        x: Math.max(0, this.logicalWidth - CAPSULE_RIGHT_MARGIN - CAPSULE_WIDTH),
        y: Math.max(0, safe.top + CAPSULE_TOP_OFFSET),
        width: CAPSULE_WIDTH,
        height: CAPSULE_HEIGHT,
      };
    }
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

  onResize(handler: ResizeHandler): () => void {
    this.resizeHandlers.add(handler);
    return () => {
      this.resizeHandlers.delete(handler);
    };
  }

  loadStorage<T>(key: string, fallback: T): T {
    try {
      const raw = this.tt.getStorageSync(key);
      if (raw === undefined || raw === null || raw === '') return fallback;
      if (typeof raw === 'string') {
        return JSON.parse(raw) as T;
      }
      return raw as T;
    } catch {
      return fallback;
    }
  }

  saveStorage<T>(key: string, value: T): boolean {
    try {
      this.tt.setStorageSync(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  onSuspend(handler: () => void): void {
    this.tt.onHide?.(handler);
  }

  vibrateLight(): void {
    try {
      this.tt.vibrateShort?.({ type: 'light' });
    } catch {
      // 部分基础库不支持或设备无马达，忽略。
    }
  }

  getPlatformName(): string {
    return 'douyin';
  }

  private applyCanvasSize(): void {
    this.logicalWidth = Math.max(1, this.systemInfo.windowWidth);
    this.logicalHeight = Math.max(1, this.systemInfo.windowHeight);
    this.dpr = Math.max(1, Math.min(this.systemInfo.pixelRatio ?? 1, 3));
    this.canvas.width = Math.max(1, Math.round(this.logicalWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.logicalHeight * this.dpr));
  }

  private emitResize(): void {
    const metrics: ViewportMetrics = {
      width: this.logicalWidth,
      height: this.logicalHeight,
      dpr: this.dpr,
    };
    this.resizeHandlers.forEach((handler) => handler(metrics));
  }

  private touchToLogical(touch: DouyinTouch): { x: number; y: number } {
    const clientX = touch.clientX ?? touch.pageX ?? touch.x ?? 0;
    const clientY = touch.clientY ?? touch.pageY ?? touch.y ?? 0;
    return { x: clientX, y: clientY };
  }

  private handleTouchStart(event: DouyinTouchEvent): void {
    const touches = event.changedTouches ?? event.touches ?? [];
    for (const touch of touches) {
      const id = touch.identifier ?? 0;
      const pos = this.touchToLogical(touch);
      const track: PointerTrack = {
        startX: pos.x,
        startY: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        x: pos.x,
        y: pos.y,
        down: true,
        pointerType: 'touch',
      };
      this.pointers.set(id, track);
      this.emitPointer(this.downHandlers, id, track);
    }
  }

  private handleTouchMove(event: DouyinTouchEvent): void {
    const touches = event.changedTouches ?? event.touches ?? [];
    for (const touch of touches) {
      const id = touch.identifier ?? 0;
      const pos = this.touchToLogical(touch);
      const existing = this.pointers.get(id);
      if (!existing) {
        const track: PointerTrack = {
          startX: pos.x,
          startY: pos.y,
          prevX: pos.x,
          prevY: pos.y,
          x: pos.x,
          y: pos.y,
          down: true,
          pointerType: 'touch',
        };
        this.pointers.set(id, track);
        this.emitPointer(this.moveHandlers, id, track);
        continue;
      }
      existing.prevX = existing.x;
      existing.prevY = existing.y;
      existing.x = pos.x;
      existing.y = pos.y;
      existing.down = true;
      this.emitPointer(this.moveHandlers, id, existing);
    }
  }

  private handleTouchEnd(event: DouyinTouchEvent): void {
    const touches = event.changedTouches ?? event.touches ?? [];
    for (const touch of touches) {
      const id = touch.identifier ?? 0;
      const track = this.pointers.get(id);
      if (!track) continue;
      const pos = this.touchToLogical(touch);
      const hasCoords =
        touch.clientX !== undefined ||
        touch.clientY !== undefined ||
        touch.pageX !== undefined ||
        touch.pageY !== undefined ||
        touch.x !== undefined ||
        touch.y !== undefined;
      if (hasCoords) {
        track.prevX = track.x;
        track.prevY = track.y;
        track.x = pos.x;
        track.y = pos.y;
      }
      track.down = false;
      this.emitPointer(this.upHandlers, id, track);
      this.pointers.delete(id);
    }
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
