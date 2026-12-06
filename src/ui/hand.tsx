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
              '--rot': `${((r(1) - 0.5) * 7).toFixed(2)}deg`,
              '--dy': `${((r(2) - 0.5) * 0.09).toFixed(3)}em`,
              '--sc': (0.94 + r(3) * 0.12).toFixed(3),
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

/**
 * SVG filters shared by the interface: edges that wander like a crayon held
 * by hand, and a waxy grain that lets the paper show through the stroke.
 */
export function InkFilters() {
  return (
    <svg className="ink-defs" aria-hidden="true" focusable="false" width="0" height="0">
      <defs>
        <filter id="hand-edge" x="-10%" y="-18%" width="120%" height="136%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="wob" />
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="4.8" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="crayon-stroke" x="-10%" y="-18%" width="120%" height="136%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="9" result="wob" />
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="5.2" xChannelSelector="R" yChannelSelector="G" result="moved" />
          <feTurbulence type="fractalNoise" baseFrequency="1.1 0.35" numOctaves="2" seed="2" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="mask" />
          <feComposite in="moved" in2="mask" operator="in" />
        </filter>
        <filter id="crayon-text" x="-4%" y="-16%" width="108%" height="132%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4 0.6" numOctaves="2" seed="5" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.55" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}
