import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../../config/site';
import { cn } from '../../lib/cn';

const SCROLLED_THRESHOLD_PX = 8;

/** Index of the nav item matching `pathname` ("/" matches only exactly), or -1. */
function activeIndex(pathname: string): number {
  if (pathname === '/') return 0;
  return NAV_ITEMS.findIndex((item) => item.to !== '/' && pathname.startsWith(item.to));
}

function useScrolled(threshold: number): boolean {
  const [scrolled, setScrolled] = useState(() => window.scrollY > threshold);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return scrolled;
}

/** Floating pill navigation with a sliding active-item indicator. */
export function Navbar() {
  const { pathname } = useLocation();
  const scrolled = useScrolled(SCROLLED_THRESHOLD_PX);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLLIElement>(null);
  const positionedRef = useRef(false);
  const index = activeIndex(pathname);

  // Position the sliding indicator directly via the DOM (no re-render needed).
  useLayoutEffect(() => {
    const measure = () => {
      const bar = indicatorRef.current;
      const el = index >= 0 ? linkRefs.current[index] : null;
      if (!bar) return;
      if (!el) {
        bar.style.opacity = '0';
        positionedRef.current = false;
        return;
      }
      if (!positionedRef.current) {
        bar.style.transition = 'none';
      }
      bar.style.opacity = '1';
      bar.style.left = `${el.offsetLeft}px`;
      bar.style.width = `${el.offsetWidth}px`;
      if (!positionedRef.current) {
        // Flush initial position before enabling sliding transitions
        void bar.offsetWidth;
        bar.style.transition = '';
        positionedRef.current = true;
      }
    };

    measure();

    const listEl = listRef.current;
    const observer =
      listEl && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (listEl && observer) {
      observer.observe(listEl);
    }

    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [index]);

  return (
    <header className="fixed top-0 inset-x-0 z-50 flex justify-center pt-4 px-4 pointer-events-none">
      <nav
        id="main-nav"
        aria-label="Main"
        className={cn(
          'pointer-events-auto rounded-full p-1 border backdrop-blur-xl transition-[background-color,box-shadow,border-color] duration-300',
          scrolled
            ? 'bg-glass-strong border-glass-border shadow-[0_8px_30px_-10px_hsl(222_30%_20%/0.18)]'
            : 'bg-glass border-glass-border shadow-none',
        )}
      >
        <ul ref={listRef} className="relative flex items-center gap-0.5">
          <li
            ref={indicatorRef}
            aria-hidden
            role="presentation"
            className="pointer-events-none absolute inset-y-0 left-0 w-0 opacity-0 rounded-full bg-primary shadow-sm shadow-primary/30 transition-[left,width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          />
          {NAV_ITEMS.map(({ to, label }, i) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                ref={(el) => {
                  linkRefs.current[i] = el;
                }}
                className={cn(
                  'relative z-10 block px-3.5 sm:px-4 py-1.5 rounded-full text-sm font-medium transition-colors duration-200',
                  i === index ? 'text-white' : 'text-text-secondary hover:text-text',
                )}
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
