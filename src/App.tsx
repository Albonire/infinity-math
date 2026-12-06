/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { MATH_ERAS } from './data/mathEras';
import { InfiniteZoomScene } from './three/InfiniteZoomScene';
import { wrapIndex } from './utils/zoomMath';

function parseInitialParams(): { era: number; paused: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const eraRaw = params.get('era');
    const era = eraRaw !== null && Number.isFinite(Number(eraRaw))
      ? wrapIndex(Math.round(Number(eraRaw)), MATH_ERAS.length)
      : 0;
    const paused = params.get('paused') === '1';
    return { era, paused };
  } catch {
    return { era: 0, paused: false };
  }
}

export default function App() {
  const initialRef = useRef(parseInitialParams());
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<InfiniteZoomScene | null>(null);
  const dragActiveRef = useRef<boolean>(false);
  const lastDragYRef = useRef<number>(0);

  const [activeEraIndex, setActiveEraIndex] = useState<number>(initialRef.current.era);
  const [zoomProgress, setZoomProgress] = useState<number>(initialRef.current.era);
  const [isPaused, setIsPaused] = useState<boolean>(initialRef.current.paused);
  const [hasInteracted, setHasInteracted] = useState<boolean>(initialRef.current.era > 0);
  const [contextLost, setContextLost] = useState<boolean>(false);

  // Mount Three.js WebGL scene once in isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scene = new InfiniteZoomScene(
      mount,
      {
        onEraChange: (eraIdx, zoom) => {
          setActiveEraIndex(eraIdx);
          setZoomProgress(zoom);
        },
        onContextLost: (lost) => {
          setContextLost(lost);
        },
      },
      {
        initialEra: initialRef.current.era,
        initialPaused: initialRef.current.paused || motionQuery.matches,
        reducedMotion: motionQuery.matches,
      }
    );
    sceneRef.current = scene;

    if (motionQuery.matches) {
      setIsPaused(true);
    }

    const onMotionChange = (e: MediaQueryListEvent) => {
      scene.setReducedMotion(e.matches);
      if (e.matches) {
        scene.setPaused(true);
        setIsPaused(true);
      }
    };
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      motionQuery.removeEventListener('change', onMotionChange);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Direct infinite bidirectional wheel, touch/pointer drag, pointer grazing light, and keyboard navigation
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setHasInteracted(true);
      // Scale wheel delta smoothly so both trackpads and mouse wheels feel silky and intuitive
      const delta = e.deltaY * 0.00145;
      sceneRef.current?.nudgeZoom(delta);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragActiveRef.current = true;
      lastDragYRef.current = e.clientY;
      setHasInteracted(true);
      mount.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      sceneRef.current?.setPointer(nx, ny);

      if (dragActiveRef.current) {
        const dy = lastDragYRef.current - e.clientY;
        lastDragYRef.current = e.clientY;
        sceneRef.current?.nudgeZoom(dy * 0.0042);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragActiveRef.current) return;
      dragActiveRef.current = false;
      mount.releasePointerCapture?.(e.pointerId);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setHasInteracted(true);
        sceneRef.current?.nudgeZoom(0.5);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setHasInteracted(true);
        sceneRef.current?.nudgeZoom(-0.5);
      } else if (e.key === ' ' && (e.target as HTMLElement | null)?.tagName !== 'BUTTON') {
        e.preventDefault();
        setIsPaused((prev) => {
          const next = !prev;
          sceneRef.current?.setPaused(next);
          return next;
        });
      }
    };

    mount.addEventListener('wheel', onWheel, { passive: false });
    mount.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mount.removeEventListener('wheel', onWheel);
      mount.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const togglePause = () => {
    setHasInteracted(true);
    setIsPaused((prev) => {
      const next = !prev;
      sceneRef.current?.setPaused(next);
      return next;
    });
  };

  const activeEra = MATH_ERAS[activeEraIndex] ?? MATH_ERAS[0];
  const tagText = hasInteracted
    ? activeEra.caption
    : `${activeEra.caption} · Desliza para viajar`;

  return (
    <main
      id="storybook-root"
      data-testid="infinite-zoom-app"
      data-active-era={activeEra.id}
      data-active-index={activeEra.index}
      data-zoom-progress={zoomProgress.toFixed(2)}
      data-paused={String(isPaused)}
      className="relative w-full h-full overflow-hidden bg-[#f5f0e3]"
    >
      {/* Screen-reader title & live scenic story narration */}
      <h1 className="sr-only">
        Tiempo Matemático: un viaje infinito al óleo y crayón desde el 20.000 a. C. hasta 2026
      </h1>
      <p role="status" aria-live="polite" className="sr-only">
        {activeEra.storyAlt}
      </p>

      {/* 100% Full-Viewport Handcrafted Crayon & Oil WebGL Canvas */}
      <div
        ref={canvasMountRef}
        role="img"
        tabIndex={0}
        aria-label="Ilustración interactiva al óleo y crayón que avanza en zoom infinito por la historia de las matemáticas desde el 20.000 a. C. hasta 2026."
        className="fixed inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline-3 focus-visible:outline-[#1c2450] focus-visible:-outline-offset-6"
      />

      {/* Graceful WebGL context loss message */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#f5f0e3]/95 p-6 text-center"
        >
          <p className="max-w-md border-2 border-[#1c2450] rounded-[3px] bg-[#f5f0e3] px-5 py-4 text-sm text-[#1c2450]">
            El lienzo WebGL se pausó un instante. Recarga la página si no se restablece en unos
            segundos.
          </p>
        </div>
      )}

      {/* Minimal Paper-and-Ink Floating Storybook Tag (zero navbar, zero heavy dock!) */}
      <div
        data-testid="story-tag"
        className="fixed left-1/2 bottom-[max(0.9rem,env(safe-area-inset-bottom,0px))] -translate-x-1/2 z-10 flex items-center gap-3 sm:gap-3.5 w-max max-w-[calc(100vw-1.5rem)] px-3.5 py-2 sm:px-4 sm:py-2 bg-[#f5f0e3] border-2 border-[#1c2450] rounded-[3px] text-[#1c2450] shadow-[0_6px_20px_rgba(28,36,80,0.16)]"
      >
        <p className="m-0 text-xs sm:text-[15px] leading-snug font-medium tabular-nums text-balance">
          {tagText}
        </p>
        <button
          type="button"
          data-testid="pause-toggle"
          onClick={togglePause}
          aria-pressed={isPaused}
          className="shrink-0 min-w-[4.7rem] min-h-[34px] px-2.5 py-1 text-xs sm:text-sm font-medium text-[#1c2450] bg-transparent hover:bg-[#1c2450] hover:text-[#f5f0e3] border-2 border-[#1c2450] rounded-[3px] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-3 focus-visible:outline-[#1c2450] focus-visible:outline-offset-2"
        >
          {isPaused ? 'Seguir' : 'Pausar'}
        </button>
      </div>
    </main>
  );
}
