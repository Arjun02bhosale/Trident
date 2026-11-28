import { cn } from '@/lib/utils';
import { orgTheme } from '@/lib/constants';

/** Trident mark: three prongs, one per organisation. */
export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-8', className)}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <rect x="7" y="9" width="4.5" height="14" rx="2.25" className="fill-rubiks" />
      <rect x="13.75" y="6" width="4.5" height="20" rx="2.25" className="fill-logica" />
      <rect x="20.5" y="9" width="4.5" height="14" rx="2.25" className="fill-neutrino" />
    </svg>
  );
}

export function Logo({ className }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight">Trident</span>
    </div>
  );
}

/** The organisation's glyph on a tile of its own colour. */
export function OrgGlyph({ organisation, size = 'md', className }) {
  const theme = orgTheme(organisation);
  const Icon = theme.icon;
  const sizes = {
    sm: 'size-6 rounded-md [&_svg]:size-3.5',
    md: 'size-9 rounded-lg [&_svg]:size-[18px]',
    lg: 'size-14 rounded-2xl [&_svg]:size-7',
  };
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', sizes[size], className)}
      style={{ background: `hsl(${theme.hsl})`, color: `hsl(${theme.foreground})` }}
    >
      <Icon strokeWidth={2.2} />
    </span>
  );
}

export function OrgDot({ organisation, className }) {
  const theme = orgTheme(organisation);
  return (
    <span className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: `hsl(${theme.hsl})` }} />
  );
}
