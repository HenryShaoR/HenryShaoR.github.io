import { useEffect } from 'react';
import { SITE_NAME } from '../config/site';

/** Sets the browser tab title, e.g. "Projects · Ruiheng (Henry) Shao". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
