import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Background } from './Background';
import { Footer } from './layout/Footer';
import { Navbar } from './layout/Navbar';
import { isDemoPath } from '../demos/registry';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

/** App shell: background, navbar, routed page, and footer (hidden on full-height demos). */
export function MainLayout() {
  const { pathname } = useLocation();
  const isDemoPage = isDemoPath(pathname);

  return (
    <div className={isDemoPage ? 'h-dvh overflow-hidden flex flex-col' : 'min-h-screen flex flex-col'}>
      <ScrollToTop />
      <Background />
      <Navbar />

      <main className={isDemoPage ? 'flex-1 min-h-0 flex flex-col' : 'flex-1'}>
        <Outlet />
      </main>

      {!isDemoPage && <Footer />}
    </div>
  );
}
