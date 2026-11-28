import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import { TASK_STATUSES } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { useCreateTask, useUpdateTask } from '@/hooks/useTasks';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';

const schema = z.object({
  title: z.string().trim().min(1, 'Give the task a title').max(200),
  description: z.string().max(5000),
  status: z.enum(TASK_STATUSES),
  assignee: z.string(),
  dueDate: z.string(),
});

export function TaskFormDialog({ open, onOpenChange, task, defaultStatus = 'To Do', members = [], projectId, onDelete }) {
  const isEdit = Boolean(task);
  const createTask = useCreateTask(projectId);
  const updateTask = useUpdateTask(projectId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!open) return;
    reset({
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? defaultStatus,
      assignee: task?.assignee?._id ?? '',
      dueDate: task?.dueDate ? format(new Date(task.dueDate), 'yyyy-MM-dd') : '',
    });
  }, [open, task, defaultStatus, reset]);

  // Assignee may be someone who has since lost access — keep them selectable so the form doesn't silently change it.
  const options = task?.assignee && !members.some((m) => m._id === task.assignee._id) ? [...members, task.assignee] : members;

  const onSubmit = async (values) => {
    const data = {
      title: values.title,
      description: values.description,
      status: values.status,
      assignee: values.assignee || null,
      // Noon local time keeps the date stable across time zones.
      dueDate: values.dueDate ? new Date(`${values.dueDate}T12:00:00`).toISOString() : null,
    };
    try {
      if (isEdit) await updateTask.mutateAsync({ taskId: task._id, data });
      else await createTask.mutateAsync(data);
      onOpenChange(false);
    } catch {
      /* toast shown */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit task' : 'Add a task'}</DialogTitle>
          <DialogDescription>
            {isEdit ? `Created ${formatDate(task.createdAt, 'd MMM yyyy, HH:mm')}` : 'It lands at the bottom of the chosen column.'}
          </DialogDescription>
        </DialogHeader>

        <form id="task-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field label="Title" htmlFor="t-title" error={errors.title?.message} required>
            <Input id="t-title" autoFocus placeholder="e.g. Draft the kickoff deck" aria-invalid={Boolean(errors.title)} {...register('title')} />
          </Field>
          <Field label="Description" htmlFor="t-desc" error={errors.description?.message}>
            <Textarea id="t-desc" rows={3} placeholder="Details, links, acceptance criteria…" {...register('description')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Status" htmlFor="t-status">
              <Select id="t-status" {...register('status')}>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Assignee" htmlFor="t-assignee">
              <Select id="t-assignee" {...register('assignee')}>
                <option value="">Unassigned</option>
                {options.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due date" htmlFor="t-due">
              <Input id="t-due" type="date" {...register('dueDate')} />
            </Field>
          </div>
        </form>

        <DialogFooter className="sm:justify-between">
          {isEdit && onDelete ? (
            <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(task)}>
              <Trash2 />
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" form="task-form" variant="org" loading={isSubmitting}>
              {isEdit ? 'Save task' : 'Add task'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
