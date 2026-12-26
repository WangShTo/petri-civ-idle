import { SfxManager } from './audio/sfx';
import { GameEngine } from './core/engine';
import { WebPlatformAdapter } from './platform/webAdapter';
import { GameRenderer } from './render/renderer';

function bootstrap(): void {
  const host = document.getElementById('app') ?? document.body;
  let canvas = host.querySelector('canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    host.appendChild(canvas);
  }

  const adapter = new WebPlatformAdapter(canvas);
  const sfx = new SfxManager();
  const engine = new GameEngine(adapter, sfx);
  const renderer = new GameRenderer(engine, adapter);

  let pointerOwnedByUi = false;

  adapter.onPointerDown((p) => {
    if (renderer.handleUiTap(p.x, p.y)) {
      pointerOwnedByUi = true;
      return;
    }
    pointerOwnedByUi = false;
    engine.onDishPointerDown(p.x, p.y, p.pointerType);
  });

  adapter.onPointerMove((p) => {
    if (pointerOwnedByUi || !p.isDown) return;
    engine.onDishPointerMove(p.x, p.y, p.pointerType);
  });

  adapter.onPointerUp((p) => {
    if (pointerOwnedByUi) {
      pointerOwnedByUi = false;
      engine.saveRun();
      return;
    }
    engine.onDishPointerUp(p.x, p.y, p.pointerType);
    if (engine.pointer.movedDist <= 12) engine.saveRun();
  });

  adapter.onWheel?.((deltaY, x, y) => {
    if (renderer.isOverlayBlockingDish()) return;
    const factor = deltaY < 0 ? 1.16 : 1 / 1.16;
    engine.zoomCameraBy(factor, x, y);
  });

  adapter.onPinch?.((scaleFactor, cx, cy) => {
    if (renderer.isOverlayBlockingDish()) return;
    engine.zoomCameraBy(scaleFactor, cx, cy);
  });

  // Expose tiny debug hook for automated QA & quick testing of late stages
  (window as unknown as Record<string, unknown>).__PETRI_GAME__ = {
    engine,
    renderer,
    adapter,
  };

  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    engine.update(dt);
    renderer.render(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
