import { useEffect, useRef } from 'react';

/**
 * Calm site background: static top glow and a fading dot grid whose dots
 * darken near the pointer on pointer-fine devices (disabled for reduced-motion
 * users).
 */
export function Background() {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        gridRef.current?.style.setProperty('--mx', `${e.clientX}px`);
        gridRef.current?.style.setProperty('--my', `${e.clientY}px`);
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      gridRef.current?.style.setProperty('--mx', '-999px');
      gridRef.current?.style.setProperty('--my', '-999px');
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* Top glow */}
      <div className="absolute left-1/2 -top-[340px] -translate-x-1/2 w-[1100px] h-[620px] rounded-full bg-[radial-gradient(closest-side,hsl(228_80%_88%/0.55),transparent)]" />
      {/* Dot grid with cursor opacity highlight */}
      <div ref={gridRef} className="absolute inset-0 bg-dot-grid" />
    </div>
  );
}
