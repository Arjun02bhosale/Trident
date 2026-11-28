import { useEffect } from 'react';
import { orgTheme } from '@/lib/constants';

/** Re-tints the whole UI (buttons, focus rings, active tabs, calendar) to an organisation's colour. */
export function useOrgAccent(slug) {
  useEffect(() => {
    if (!slug) return undefined;
    const root = document.documentElement;
    const theme = orgTheme(slug);
    root.style.setProperty('--org', theme.hsl);
    root.style.setProperty('--org-foreground', theme.foreground);
    return () => {
      root.style.removeProperty('--org');
      root.style.removeProperty('--org-foreground');
    };
  }, [slug]);
}
