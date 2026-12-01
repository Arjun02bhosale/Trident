import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Read-only presentation used when a task / event / meeting / note is opened: details are shown
 * expanded, and editing only starts from the pencil (shown to people allowed to edit).
 */
export function EditPencil({ onClick, label = 'Edit' }) {
  return (
    <Button variant="outline" onClick={onClick} aria-label={label}>
      <Pencil />
      Edit
    </Button>
  );
}

export function DetailGrid({ rows, className }) {
  const shown = rows.filter((r) => r && r.value !== undefined && r.value !== null && r.value !== false);
  return (
    <dl className={cn('grid gap-x-6 gap-y-3 sm:grid-cols-2', className)}>
      {shown.map((r) => (
        <div key={r.label} className={cn('min-w-0', r.wide && 'sm:col-span-2')}>
          <dt className="text-xs font-medium text-muted-foreground">{r.label}</dt>
          <dd className="mt-0.5 min-w-0 break-words text-sm">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LongText({ text, empty = 'No description.' }) {
  if (!text?.trim()) return <p className="text-sm italic text-muted-foreground">{empty}</p>;
  return <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{text}</p>;
}

export function ReadOnlyNote() {
  return <p className="text-xs text-muted-foreground">Only project admins (or whoever created it) can edit this.</p>;
}
