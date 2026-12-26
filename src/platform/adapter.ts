export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface ViewportMetrics {
  width: number;
  height: number;
  dpr: number;
}

export interface CanvasStyleLike {
  width?: string;
  height?: string;
  left?: string;
  top?: string;
  position?: string;
  touchAction?: string;
  borderRadius?: string;
  boxShadow?: string;
  display?: string;
}

export interface CanvasSurface {
  width: number;
  height: number;
  style?: CanvasStyleLike;
  getContext(contextId: '2d'): CanvasRenderingContext2D | null;
}

export interface PointerData {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  startX: number;
  startY: number;
  isDown: boolean;
  pointerType?: string;
}

export type PointerHandler = (data: PointerData) => void;
export type WheelHandler = (deltaY: number, x: number, y: number) => void;
export type PinchHandler = (scaleFactor: number, cx: number, cy: number) => void;
export type ResizeHandler = (metrics: ViewportMetrics) => void;

export interface PlatformAdapter {
  getCanvas(): CanvasSurface;
  getLogicalSize(): Size;
  getDpr(): number;
  getSafeArea(): SafeAreaInsets;
  getCapsuleRect(): Rect;
  onPointerDown(handler: PointerHandler): () => void;
  onPointerMove(handler: PointerHandler): () => void;
  onPointerUp(handler: PointerHandler): () => void;
  onWheel?(handler: WheelHandler): () => void;
  onPinch?(handler: PinchHandler): () => void;
  onResize(handler: ResizeHandler): () => void;
  loadStorage<T>(key: string, fallback: T): T;
  saveStorage<T>(key: string, value: T): boolean;
  onSuspend?(handler: () => void): void;
  vibrateLight(): void;
  getPlatformName(): string;
}
