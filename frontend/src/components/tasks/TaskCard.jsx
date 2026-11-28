import { forwardRef } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { isPast, isToday } from 'date-fns';
import { CalendarClock, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function DueDate({ date, completed }) {
  if (!date) return null;
  const d = new Date(date);
  const overdue = !completed && isPast(d) && !isToday(d);
  const today = !completed && isToday(d);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium',
        overdue ? 'bg-destructive/10 text-destructive' : today ? 'bg-status-pending/15 text-status-pending' : 'bg-muted text-muted-foreground'
      )}
    >
      <CalendarClock className="size-3" />
      {today ? 'Today' : formatDate(d, 'd MMM')}
    </span>
  );
}

/** Presentational card (also used inside the drag overlay). */
export const TaskCardView = forwardRef(function TaskCardView(
  { task, onOpen, onDelete, dragging, overlay, className, ...props },
  ref
) {
  return (
    <div
      ref={ref}
      className={cn(
        'group relative cursor-grab touch-none rounded-lg border bg-card p-3 text-left shadow-sm transition-shadow hover:border-org/40 hover:shadow-soft active:cursor-grabbing',
        dragging && 'opacity-40',
        overlay && 'rotate-[1.5deg] cursor-grabbing border-org/50 shadow-lift',
        className
      )}
      onClick={() => onOpen?.(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen?.(task);
      }}
      {...props}
    >
      <div className="flex items-start gap-2">
        <p className={cn('min-w-0 flex-1 text-sm font-medium leading-snug', task.status === 'Completed' && 'text-muted-foreground line-through decoration-muted-foreground/50')}>
          {task.title}
        </p>
        {onDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="-mr-1.5 -mt-1 size-7 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                aria-label="Task actions"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={() => onOpen(task)}>
                <Pencil />
                Edit task
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => onDelete(task)}>
                <Trash2 />
                Delete task
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {task.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.description}</p>}
      {(task.dueDate || task.assignee) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <DueDate date={task.dueDate} completed={task.status === 'Completed'} />
          {task.assignee ? <UserAvatar user={task.assignee} size="xs" withTooltip className="ml-auto" /> : <span />}
        </div>
      )}
    </div>
  );
});

export function SortableTaskCard({ task, onOpen, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task._id,
    data: { type: 'task', status: task.status },
  });

  return (
    <TaskCardView
      ref={setNodeRef}
      task={task}
      onOpen={onOpen}
      onDelete={onDelete}
      dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
    />
  );
}
