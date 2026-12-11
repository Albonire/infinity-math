import type { CSSProperties } from 'react';

/** A small deterministic hash in [0, 1), so letters keep their wobble between renders. */
function rand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function seedOf(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 100003;
  return h;
}

/**
 * Text lettered by hand: every glyph gets its own tilt, size and baseline,
 * and when the text changes the letters are written in one after another.
 * Screen readers get the plain string.
 */
export function Lettered({ text, className, as: Tag = 'span', id }: { text: string; className?: string; as?: 'span' | 'h1' | 'h2'; id?: string }) {
  const seed = seedOf(text);
  let n = 0;
  const words = text.split(' ');
  return (
    <Tag className={`lettered ${className ?? ''}`} id={id}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span className="word" aria-hidden="true" key={`${w}-${word}`}>
          {Array.from(word).map((ch) => {
            const i = n++;
            const r = (k: number) => rand(seed + i * 13.37 + k);
            const style = {
              '--rot': `${((r(1) - 0.5) * 1.9).toFixed(2)}deg`,
              '--dy': `${((r(2) - 0.5) * 0.036).toFixed(3)}em`,
              '--sc': (0.97 + r(3) * 0.06).toFixed(3),
              '--i': i,
            } as CSSProperties;
            return (
              <span className="glyph" style={style} key={i}>
                {ch}
              </span>
            );
          })}
          {w < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  );
}

/** The waxy grain that lets the paper show through hand-lettered titles. */
export function InkFilters() {
  return (
    <svg className="ink-defs" aria-hidden="true" focusable="false" width="0" height="0">
      <defs>
        <filter id="crayon-text" x="-4%" y="-16%" width="108%" height="132%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4 0.6" numOctaves="2" seed="5" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.55" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
        {/* crayon lines for the interface: a slightly shaky edge, then the paper's tooth eats into the wax */}
        <filter id="crayon-line" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="shake" />
          <feDisplacementMap in="SourceGraphic" in2="shake" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="shaken" />
          <feTurbulence type="fractalNoise" baseFrequency="1.6 0.7" numOctaves="2" seed="4" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.6" result="mask" />
          <feComposite in="shaken" in2="mask" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}
