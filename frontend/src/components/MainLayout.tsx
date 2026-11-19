import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { clsx } from 'clsx';
import { Github, Linkedin } from './Icons';
import { Background } from './Background';
import { SITE_NAME } from '../lib/format';

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/education', label: 'Education' },
  { to: '/hobbies', label: 'Hobbies' },
];

const socials = [
  { href: 'https://github.com/HenryShaoR', label: 'GitHub', Icon: Github },
  { href: 'https://www.linkedin.com/in/ruihengshao', label: 'LinkedIn', Icon: Linkedin },
];

function activeIndex(pathname: string): number {
  if (pathname === '/') return 0;
  return navItems.findIndex((item) => item.to !== '/' && pathname.startsWith(item.to));
}

function Navbar() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLLIElement>(null);
  const positionedRef = useRef(false);
  const index = activeIndex(pathname);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        className={clsx(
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
          {navItems.map(({ to, label }, i) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                ref={(el) => {
                  linkRefs.current[i] = el;
                }}
                className={clsx(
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

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export function MainLayout() {
  const { pathname } = useLocation();
  const isDemoPage = pathname.endsWith('/demo');

  return (
    <div className={isDemoPage ? 'h-dvh overflow-hidden flex flex-col' : 'min-h-screen flex flex-col'}>
      <ScrollToTop />
      <Background />
      <Navbar />

      <main className={isDemoPage ? 'flex-1 min-h-0 flex flex-col' : 'flex-1'}>
        <Outlet />
      </main>

      {!isDemoPage && (
        <footer className="mt-auto">
          <div className="max-w-3xl lg:max-w-5xl mx-auto px-6">
            <div className="border-t border-border py-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono text-xs text-text-tertiary">
                &copy; {new Date().getFullYear()} {SITE_NAME}
              </p>
              <div className="flex items-center gap-1 -ml-2 sm:ml-0 sm:-mr-2">
                {socials.map(({ href, label, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="p-2 rounded-full text-text-tertiary hover:text-text hover:bg-surface-hover transition-colors duration-200"
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
