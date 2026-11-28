import { Atom, Box, Braces, Building2, CheckCircle2, Circle, CircleDashed, PauseCircle } from 'lucide-react';

export const TASK_STATUSES = ['To Do', 'In Progress', 'Pending', 'Completed'];

export const STATUS_META = {
  'To Do': { token: 'status-todo', icon: Circle, dot: 'bg-status-todo', text: 'text-status-todo' },
  'In Progress': {
    token: 'status-progress',
    icon: CircleDashed,
    dot: 'bg-status-progress',
    text: 'text-status-progress',
  },
  Pending: { token: 'status-pending', icon: PauseCircle, dot: 'bg-status-pending', text: 'text-status-pending' },
  Completed: { token: 'status-done', icon: CheckCircle2, dot: 'bg-status-done', text: 'text-status-done' },
};

/** Each organisation has its own accent that re-tints the UI while you work inside it. */
export const ORG_THEMES = {
  'rubiks-work': {
    token: 'org-rubiks',
    hsl: '38 92% 50%',
    foreground: '232 38% 13%',
    icon: Box,
    tagline: 'Cube-solid delivery',
  },
  'logica-work': {
    token: 'org-logica',
    hsl: '222 88% 55%',
    foreground: '0 0% 100%',
    icon: Braces,
    tagline: 'Logic-first builds',
  },
  neutrinowork: {
    token: 'org-neutrino',
    hsl: '258 84% 63%',
    foreground: '0 0% 100%',
    icon: Atom,
    tagline: 'Small team, big reach',
  },
};

export const DEFAULT_ORG_THEME = {
  token: 'org',
  hsl: '233 62% 56%',
  foreground: '0 0% 100%',
  icon: Building2,
  tagline: '',
};

export function orgTheme(slugOrOrg) {
  const slug = typeof slugOrOrg === 'string' ? slugOrOrg : slugOrOrg?.slug;
  return ORG_THEMES[slug] || DEFAULT_ORG_THEME;
}

/** Inline style that scopes the --org accent to an element subtree. */
export function orgStyle(slugOrOrg) {
  const theme = orgTheme(slugOrOrg);
  return { '--org': theme.hsl, '--org-foreground': theme.foreground };
}

export const MAX_PDF_SIZE = 10 * 1024 * 1024;
