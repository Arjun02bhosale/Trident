import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KanbanSquare, List, ListTodo, Plus, Search } from 'lucide-react';
import { useDeleteTask, useTasks, useUpdateTask } from '@/hooks/useTasks';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { KanbanBoard } from '@/components/tasks/KanbanBoard';
import { TaskListView } from '@/components/tasks/TaskListView';
import { TaskFormDialog } from '@/components/tasks/TaskFormDialog';

const VIEW_KEY = 'pm_task_view';

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'board';
  } catch {
    return 'board';
  }
}

export function TasksTab({ project }) {
  const projectId = project._id;
  const qc = useQueryClient();
  const { data: tasks, isLoading } = useTasks(projectId);
  const updateTask = useUpdateTask(projectId);
  const deleteTask = useDeleteTask(projectId);

  const [view, setView] = useState(readView);
  const [search, setSearch] = useState('');
  const [assignee, setAssignee] = useState('all');
  const [formTask, setFormTask] = useState(undefined); // undefined closed, null new
  const [defaultStatus, setDefaultStatus] = useState('To Do');
  const [deleting, setDeleting] = useState(null);

  const changeView = (v) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tasks || []).filter(
      (t) =>
        (!q || t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)) &&
        (assignee === 'all' || (assignee === 'none' ? !t.assignee : t.assignee?._id === assignee))
    );
  }, [tasks, search, assignee]);

  // Drag-and-drop: apply to the cache synchronously so the card never jumps back, then persist.
  const handleMove = (taskId, patch) => {
    const key = ['tasks', projectId];
    const previous = qc.getQueryData(key);
    qc.setQueryData(key, (old = []) => old.map((t) => (t._id === taskId ? { ...t, ...patch } : t)));
    updateTask.mutate({ taskId, data: patch, silent: true, previous });
  };

  const handleStatusChange = (task, status) => {
    const column = (tasks || []).filter((t) => t.status === status);
    const order = column.length ? Math.max(...column.map((t) => t.order)) + 1 : 0;
    handleMove(task._id, { status, order });
  };

  const openNew = (status = 'To Do') => {
    setDefaultStatus(status);
    setFormTask(null);
  };

  const hasFilters = search || assignee !== 'all';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="inline-flex w-fit rounded-lg border bg-card p-1 shadow-sm" role="tablist" aria-label="Task view">
          {[
            { v: 'board', label: 'Board', icon: KanbanSquare },
            { v: 'list', label: 'List', icon: List },
          ].map(({ v, label, icon: Icon }) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => changeView(v)}
              className={cn(
                'focus-ring inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 flex-col gap-2 sm:flex-row lg:justify-end">
          <div className="relative sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks" className="pl-9" aria-label="Search tasks" />
          </div>
          <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="sm:w-48" aria-label="Filter by assignee">
            <option value="all">Everyone</option>
            <option value="none">Unassigned</option>
            {project.assignedUsers.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </Select>
          <Button variant="org" onClick={() => openNew()}>
            <Plus />
            Add task
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex gap-4 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-[290px] shrink-0 space-y-2 xl:flex-1">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-24 rounded-lg" />
              <Skeleton className="h-20 rounded-lg" />
            </div>
          ))}
        </div>
      ) : !tasks?.length ? (
        <EmptyState
          icon={ListTodo}
          title="No tasks yet"
          description="Break the project into tasks and move them across the board as work progresses."
          action={
            <Button variant="org" onClick={() => openNew()}>
              <Plus />
              Add the first task
            </Button>
          }
        />
      ) : view === 'board' ? (
        <>
          {hasFilters && (
            <p className="text-sm text-muted-foreground">
              Showing {filtered.length} of {tasks.length} tasks.{' '}
              <button className="font-medium text-foreground hover:underline" onClick={() => { setSearch(''); setAssignee('all'); }}>
                Clear filters
              </button>
            </p>
          )}
          <KanbanBoard tasks={filtered} onMove={handleMove} onOpen={setFormTask} onDelete={setDeleting} onAdd={openNew} />
        </>
      ) : filtered.length ? (
        <TaskListView tasks={filtered} onOpen={setFormTask} onDelete={setDeleting} onStatusChange={handleStatusChange} />
      ) : (
        <EmptyState icon={Search} title="No tasks match" description="Try another search or assignee." />
      )}

      <TaskFormDialog
        open={formTask !== undefined}
        onOpenChange={(o) => !o && setFormTask(undefined)}
        task={formTask || undefined}
        defaultStatus={defaultStatus}
        members={project.assignedUsers}
        projectId={projectId}
        onDelete={(t) => {
          setFormTask(undefined);
          setDeleting(t);
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this task?"
        description={`“${deleting?.title}” will be removed from the board for everyone.`}
        confirmLabel="Delete task"
        loading={deleteTask.isPending}
        onConfirm={() => deleteTask.mutateAsync(deleting._id)}
      />
    </div>
  );
}
