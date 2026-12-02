import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Interactive demos keyed by project slug. Each demo is code-split so heavy
 * dependencies (xterm, onnxruntime-web) only load when a demo is opened.
 * Adding a demo = add one entry here (routes are generated from this map).
 */
export const DEMOS: Record<string, LazyExoticComponent<ComponentType>> = {
  'citadel-game': lazy(() =>
    import('./citadels/CitadelsDemo').then((m) => ({ default: m.CitadelsDemo })),
  ),
  'mushroom-detection': lazy(() => import('./fungi/FungiDemo').then((m) => ({ default: m.FungiDemo }))),
  'pointerpro-animate-service': lazy(() =>
    import('./comp2017/Comp2017Demo').then((m) => ({ default: m.Comp2017Demo })),
  ),
};

const DEMO_SUFFIX = '/demo';

/** Route path of a project's demo, e.g. "/projects/citadel-game/demo". */
export function demoPath(slug: string): string {
  return `/projects/${slug}${DEMO_SUFFIX}`;
}

/** Full-height demo pages hide the footer and lock page scrolling. */
export function isDemoPath(pathname: string): boolean {
  return pathname.endsWith(DEMO_SUFFIX);
}
