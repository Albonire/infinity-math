import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { ERAS } from './data/eras';
import { ZoomView } from './render/ZoomView';
import { CrayonIcon, PaperScrap, ScribbleRing, Underline } from './ui/crayon';
import { InkFilters, Lettered } from './ui/hand';

/** Wheel distance (in CSS pixels) that moves one drawing. */
const WHEEL_PER_DRAWING = 830;
/** Largest jump a single wheel event may cause, in drawings. */
const WHEEL_MAX = 0.35;
/** Drag distance (in CSS pixels) that moves one drawing. */
const DRAG_PER_DRAWING = 250;
/** Quiet time (ms) after which the controls step back while the journey plays. */
const IDLE_AFTER = 2600;
/** How long the story sheet takes to be put away: a little longer than .story.leaving (300 ms) in the CSS. */
const SHEET_OUT = 360;

interface Params {
  era: number;
  paused: boolean;
  /** Fixed depth and clock for reproducible pictures: ?freeze=1&z=3.4&t=2. */
  freeze: { z: number; t: number } | null;
  /** Show the frame-time and memory overlay: ?stats=1. */
  stats: boolean;
  /** Which drawing engine: the GPU stroke engine, or ?engine=raster for the painted bitmaps. */
  engine: 'raster' | 'stroke';
  /** Film grain, vignette and halation; ?film=0 turns them off. */
  film: boolean;
}

function readParams(): Params {
  const q = new URLSearchParams(window.location.search);
  const raw = q.get('era');
  let era = 0;
  if (raw) {
    const byId = ERAS.findIndex((e) => e.id === raw);
    const n = Number(raw);
    if (byId >= 0) era = byId;
    else if (Number.isInteger(n) && n >= 0 && n < ERAS.length) era = n;
  }
  const p = q.get('paused');
  const on = (k: string) => q.get(k) === '1' || q.get(k) === 'true';
  const num = (k: string, d: number) => {
    const v = Number(q.get(k));
    return q.get(k) !== null && Number.isFinite(v) ? v : d;
  };
  const freeze = on('freeze') ? { z: num('z', era), t: num('t', 0) } : null;
  return { era, paused: p === '1' || p === 'true' || !!freeze, freeze, stats: on('stats'), engine: q.get('engine') === 'raster' ? 'raster' : 'stroke', film: q.get('film') !== '0' };
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<ZoomView | null>(null);
  const [initial] = useState(readParams);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const [era, setEra] = useState(initial.era);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(initial.paused || prefersReducedMotion());
  const [story, setStory] = useState<number | null>(null);
  // the sheet is put away before it is taken off the page
  const [leaving, setLeaving] = useState(false);
  const storyOpen = story !== null;
  const closeStory = useCallback(() => setLeaving(true), []);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(
      () => {
        setStory(null);
        setLeaving(false);
      },
      prefersReducedMotion() ? 0 : SHEET_OUT
    );
    return () => window.clearTimeout(id);
  }, [leaving]);
  // the button that opened the sheet gets the focus back when it goes
  const tagRef = useRef<HTMLButtonElement>(null);
  const hadStory = useRef(false);
  useEffect(() => {
    if (storyOpen) hadStory.current = true;
    else if (hadStory.current) {
      hadStory.current = false;
      tagRef.current?.focus();
    }
  }, [storyOpen]);
  // the first drawing has not been seen yet: the title stands on the bare paper meanwhile
  const [opening, setOpening] = useState(true);
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!loading) setOpening(false);
  }, [loading]);

  // while the journey plays by itself, the controls step back; any movement brings them back
  useEffect(() => {
    let timer = 0;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE_AFTER);
    };
    wake();
    const evs = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    for (const ev of evs) window.addEventListener(ev, wake, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const ev of evs) window.removeEventListener(ev, wake);
    };
  }, []);
  const quiet = idle && !paused && !storyOpen && !opening;

  // the engine lives for the lifetime of the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = new ZoomView(
      canvas,
      { onEra: setEra, onLoading: setLoading },
      { era: initial.era, paused: initial.paused || prefersReducedMotion(), reducedMotion: prefersReducedMotion(), freeze: initial.freeze, engine: initial.engine, film: initial.film }
    );
    viewRef.current = view;
    // exposed in development only, so browser checks can read the renderer and memory
    if (import.meta.env.DEV) (window as unknown as { __zoom?: ZoomView }).__zoom = view;
    return () => {
      view.dispose();
      viewRef.current = null;
    };
  }, [initial]);

  useEffect(() => {
    viewRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    viewRef.current?.setReducedMotion(reduced);
  }, [reduced]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // wheel: must be non-passive to stop the page from scrolling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      const dz = (e.deltaY * unit) / WHEEL_PER_DRAWING;
      viewRef.current?.nudge(Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, dz)));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // drag (mouse, pen or finger): up goes deeper, down goes back
  // a press that barely moves and lets go soon is a tap: it sets a puppet off
  const drag = useRef<{ id: number; y: number; x0: number; y0: number; t0: number } | null>(null);
  const norm = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2];
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = { id: e.pointerId, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse') {
      const [nx, ny] = norm(e);
      viewRef.current?.setPointer(nx, ny, true);
      if (!drag.current) e.currentTarget.style.cursor = viewRef.current?.hover(nx, ny) ? 'pointer' : '';
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    d.y = e.clientY;
    viewRef.current?.nudge(-dy / DRAG_PER_DRAWING);
  };
  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (e.type === 'pointerup' && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8 && performance.now() - d.t0 < 400) {
      const [nx, ny] = norm(e);
      viewRef.current?.poke(nx, ny);
    }
  };

  const togglePause = useCallback(() => setPaused((p) => !p), []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const v = viewRef.current;
    if (!v) return;
    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowRight':
        v.nudge(0.08);
        break;
      case 'ArrowDown':
      case 'ArrowLeft':
        v.nudge(-0.08);
        break;
      case 'PageDown':
        v.step(1);
        break;
      case 'PageUp':
        v.step(-1);
        break;
      case ' ':
        togglePause();
        break;
      case 'Home':
        v.goTo(0);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  // Escape closes the story panel
  useEffect(() => {
    if (!storyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStory();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [storyOpen, closeStory]);

  // keep the URL in step so a drawing can be shared
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('era', ERAS[era].id);
    window.history.replaceState(null, '', url);
  }, [era]);

  const current = ERAS[era];

  return (
    <main className={quiet ? 'app quiet' : 'app'}>
      <InkFilters />
      <canvas
        ref={canvasRef}
        className="stage"
        tabIndex={0}
        role="img"
        aria-label={`${current.when}, ${current.title}. ${current.alt}`}
        aria-describedby="help"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => viewRef.current?.setPointer(0, 0, false)}
        onKeyDown={onKeyDown}
      />
      <p id="help" className="sr-only">
        Usa la rueda, arrastra hacia arriba o las flechas para viajar hacia dentro; Avance de página y Retroceso de página saltan de dibujo en dibujo; la barra espaciadora pausa.
      </p>
      <div className="sr-only" aria-live="polite">
        {current.when}, {current.title}.
      </div>

      <header className={opening ? 'brand opening' : 'brand'}>
        <Lettered as="h1" text="Tiempo matemático" />
        <p>un viaje sin fin por la historia de los números</p>
      </header>

      {initial.stats && <Stats view={viewRef} />}

      {loading && !opening && (
        <div className="loading" role="status">
          <ScribbleRing seed={5} className="loop" />
          dibujando…
        </div>
      )}
      {loading && opening && (
        <div className="sr-only" role="status">
          Dibujando
        </div>
      )}

      <footer className="dock">
        <div className="dock-row">
          <PaperScrap seed={2} ratio={11} height={48} />
          <button
            ref={tagRef}
            type="button"
            className="tag"
            onClick={() => setStory(era)}
            aria-haspopup="dialog"
            aria-expanded={storyOpen}
          >
            <span className="when">{current.when}</span>
            <Lettered className="title" text={current.title} key={current.id} />
            <span className="more">
              Historia
              <Underline seed={4} />
            </span>
          </button>
          <div className="controls">
            <button type="button" onClick={() => viewRef.current?.step(-1)} aria-label="Dibujo anterior" title="Dibujo anterior">
              <CrayonIcon name="prev" />
            </button>
            <button type="button" className="play" onClick={togglePause} aria-label={paused ? 'Seguir el viaje' : 'Pausar el viaje'} title={paused ? 'Seguir' : 'Pausar'}>
              <CrayonIcon name={paused ? 'play' : 'pause'} />
              <span className="play-label" aria-hidden="true">
                {paused ? 'Seguir' : 'Pausar'}
              </span>
            </button>
            <button type="button" onClick={() => viewRef.current?.step(1)} aria-label="Dibujo siguiente" title="Dibujo siguiente">
              <CrayonIcon name="next" />
            </button>
          </div>
        </div>
        <nav className="timeline" aria-label="Épocas">
          <svg className="timeline-line" viewBox="0 0 200 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M1 3.2 C 40 2.2, 80 4.1, 120 3 S 180 2.4, 199 3.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" filter="url(#crayon-line)" />
          </svg>
          {ERAS.map((e, i) => (
            <button
              key={e.id}
              type="button"
              className={i === era ? 'dot on' : 'dot'}
              style={{ '--n': i } as CSSProperties}
              aria-label={`${e.when}: ${e.title}`}
              aria-current={i === era ? 'step' : undefined}
              title={`${e.when} · ${e.title}`}
              onClick={() => viewRef.current?.goTo(i)}
            >
              {i === era && <ScribbleRing seed={i + 1} key={e.id} />}
            </button>
          ))}
        </nav>
      </footer>

      {story !== null && (
        <div className={leaving ? 'scrim leaving' : 'scrim'} onClick={closeStory}>
          <section
            className={leaving ? 'story leaving' : 'story'}
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-title"
            onClick={(e) => e.stopPropagation()}
          >
            <PaperScrap seed={story + 7} ratio={1.4} height={400} tooth={3.2} />
            <div className="story-body">
              <p className="when">{ERAS[story].when}</p>
              <Lettered as="h2" id="story-title" text={ERAS[story].title} />
              <p>{ERAS[story].story}</p>
              <p className="people">
                <strong>En el dibujo:</strong> {ERAS[story].people}
              </p>
              <button type="button" className="close" autoFocus onClick={closeStory}>
                <CrayonIcon name="close" size={18} />
                Cerrar
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

/** A small corner readout of frame time, for checking performance on real devices. */
function Stats({ view }: { view: React.RefObject<ZoomView | null> }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const id = window.setInterval(() => {
      const st = view.current?.stats;
      if (!st) return;
      const mem = (performance as { memory?: { usedJSHeapSize: number } }).memory;
      setText(`${st.fps.toFixed(0)} fps · ${st.ms.toFixed(1)} ms · p95 ${st.p95.toFixed(1)} ms${mem ? ` · ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : ''}`);
    }, 500);
    return () => window.clearInterval(id);
  }, [view]);
  return (
    <div className="stats" aria-hidden="true">
      {text}
    </div>
  );
}
