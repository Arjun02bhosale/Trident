import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addHours, format, setHours, setMinutes, startOfHour } from 'date-fns';
import { Trash2 } from 'lucide-react';
import { useCreateEvent, useUpdateEvent } from '@/hooks/useEvents';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { UserAvatar } from '@/components/common/UserAvatar';
import { DetailGrid, EditPencil, LongText, ReadOnlyNote } from '@/components/common/RecordView';
import { useAuth } from '@/context/AuthContext';
import { canManageRecord } from '@/api/scope';

/** When an event happens, in words. */
export function eventWhen(event) {
  const s = new Date(event.start);
  const e = new Date(event.end);
  const sameDay = format(s, 'yyyy-MM-dd') === format(e, 'yyyy-MM-dd');
  if (event.allDay) return sameDay ? `${format(s, 'EEE d MMM yyyy')} · all day` : `${format(s, 'EEE d MMM')} – ${format(e, 'EEE d MMM yyyy')} · all day`;
  return sameDay
    ? `${format(s, 'EEE d MMM yyyy')}, ${format(s, 'HH:mm')}–${format(e, 'HH:mm')}`
    : `${format(s, 'EEE d MMM, HH:mm')} – ${format(e, 'EEE d MMM yyyy, HH:mm')}`;
}

export function PeopleList({ people = [], empty = 'Nobody yet' }) {
  if (!people.length) return <span className="text-muted-foreground">{empty}</span>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1.5">
      {people.map((p) => (
        <span key={p._id} className="inline-flex items-center gap-1.5">
          <UserAvatar user={p} size="xs" />
          {p.name}
        </span>
      ))}
    </span>
  );
}

const schema = z
  .object({
    title: z.string().trim().min(1, 'Give the event a title').max(200),
    startDate: z.string().min(1, 'Pick a date'),
    endDate: z.string().min(1, 'Pick a date'),
    start: z.string(),
    end: z.string(),
    allDay: z.boolean(),
    participants: z.array(z.string()),
    description: z.string().max(5000),
  })
  .refine((v) => (v.allDay ? v.endDate >= v.startDate : `${v.endDate}T${v.end}` > `${v.startDate}T${v.start}`), {
    message: 'The end must be after the start',
    path: ['end'],
  });

function defaultsFor(event, slot) {
  if (event) {
    const s = new Date(event.start);
    const e = new Date(event.end);
    return {
      title: event.title,
      startDate: format(s, 'yyyy-MM-dd'),
      endDate: format(e, 'yyyy-MM-dd'),
      start: format(s, 'HH:mm'),
      end: format(e, 'HH:mm'),
      allDay: Boolean(event.allDay),
      participants: (event.participants || []).map((p) => p._id),
      description: event.description || '',
    };
  }
  let start = slot?.start ? new Date(slot.start) : addHours(startOfHour(new Date()), 1);
  let end = slot?.end ? new Date(slot.end) : addHours(start, 1);
  const wholeDay = start.getHours() === 0 && start.getMinutes() === 0 && slot;
  if (wholeDay) {
    start = setMinutes(setHours(start, 9), 0);
    end = addHours(start, 1);
  }
  return {
    title: '',
    startDate: format(start, 'yyyy-MM-dd'),
    endDate: format(end, 'yyyy-MM-dd'),
    start: format(start, 'HH:mm'),
    end: format(end, 'HH:mm'),
    allDay: false,
    participants: [],
    description: '',
  };
}

export function EventFormDialog({ open, onOpenChange, event, slot, scope, onDelete }) {
  const isEdit = Boolean(event);
  const create = useCreateEvent(scope);
  const update = useUpdateEvent(scope);
  const members = scope?.members || [];
  const { user } = useAuth();
  const canEdit = canManageRecord(scope, event, user?._id);
  // Existing events open read-only; the pencil switches to the form.
  const [editing, setEditing] = useState(!event);
  useEffect(() => {
    if (open) setEditing(!event);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?._id]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (open && editing) reset(defaultsFor(event, slot));
  }, [open, event, slot, reset, editing]);

  const allDay = watch('allDay');

  const onSubmit = async (v) => {
    const data = {
      title: v.title,
      description: v.description,
      allDay: v.allDay,
      participants: v.participants,
      start: new Date(`${v.startDate}T${v.allDay ? '00:00' : v.start}`).toISOString(),
      end: new Date(`${v.endDate}T${v.allDay ? '23:59' : v.end}`).toISOString(),
    };
    try {
      if (isEdit) await update.mutateAsync({ id: event._id, data });
      else await create.mutateAsync(data);
      onOpenChange(false);
      setEditing(false);
    } catch {
      /* toast shown */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className={isEdit && !editing ? 'pr-8 leading-snug' : undefined}>
            {!isEdit ? 'Add an event' : editing ? 'Edit event' : event.title}
          </DialogTitle>
          <DialogDescription>
            {isEdit && !editing
              ? eventWhen(event)
              : scope?.kind === 'organisation'
                ? 'Shown on the organisation calendar (admins only).'
                : 'Shown on the project calendar for everyone on the project.'}
          </DialogDescription>
        </DialogHeader>

        {isEdit && !editing ? (
          <>
            <div className="space-y-5">
              <DetailGrid
                rows={[
                  { label: 'When', value: eventWhen(event), wide: true },
                  { label: 'Participants', value: <PeopleList people={event.participants} />, wide: true },
                  event.createdBy?.name && { label: 'Added by', value: event.createdBy.name },
                ]}
              />
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Description</p>
                <LongText text={event.description} />
              </div>
            </div>
            <DialogFooter className="sm:items-center sm:justify-between">
              {canEdit ? (
                onDelete ? (
                  <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(event)}>
                    <Trash2 />
                    Delete event
                  </Button>
                ) : (
                  <span />
                )
              ) : (
                <ReadOnlyNote />
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                {canEdit && <EditPencil onClick={() => setEditing(true)} label="Edit event" />}
              </div>
            </DialogFooter>
          </>
        ) : (
          <>

        <form id="event-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field label="Title" htmlFor="e-title" error={errors.title?.message} required>
            <Input id="e-title" autoFocus placeholder="e.g. Design deadline" aria-invalid={Boolean(errors.title)} {...register('title')} />
          </Field>

          <Controller
            control={control}
            name="allDay"
            render={({ field }) => (
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
                <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(Boolean(v))} />
                All-day event
              </label>
            )}
          />

          <div className="grid grid-cols-2 gap-4">
            <Field label="Starts" htmlFor="e-sd" error={errors.startDate?.message} required>
              <div className="flex gap-2">
                <Input id="e-sd" type="date" {...register('startDate')} />
                {!allDay && <Input type="time" aria-label="Start time" className="w-28 shrink-0" {...register('start')} />}
              </div>
            </Field>
            <Field label="Ends" htmlFor="e-ed" error={errors.end?.message || errors.endDate?.message} required>
              <div className="flex gap-2">
                <Input id="e-ed" type="date" aria-invalid={Boolean(errors.end)} {...register('endDate')} />
                {!allDay && <Input type="time" aria-label="End time" className="w-28 shrink-0" {...register('end')} />}
              </div>
            </Field>
          </div>

          <div className="space-y-1.5">
            <Label>Participants</Label>
            {members.length === 0 ? (
              <p className="rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">No one to add yet.</p>
            ) : (
              <Controller
                control={control}
                name="participants"
                render={({ field }) => (
                  <div className="scrollbar-thin grid max-h-40 gap-1 overflow-y-auto rounded-lg border p-1.5 sm:grid-cols-2">
                    {members.map((m) => {
                      const checked = field.value?.includes(m._id);
                      return (
                        <label key={m._id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-accent">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() =>
                              field.onChange(checked ? field.value.filter((id) => id !== m._id) : [...(field.value || []), m._id])
                            }
                          />
                          <UserAvatar user={m} size="xs" />
                          <span className="truncate">{m.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              />
            )}
          </div>

          <Field label="Description" htmlFor="e-desc" error={errors.description?.message}>
            <Textarea id="e-desc" rows={3} placeholder="Details, location, links…" {...register('description')} />
          </Field>
        </form>

        <DialogFooter className="sm:justify-between">
          {isEdit && onDelete ? (
            <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(event)}>
              <Trash2 />
              Delete event
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => (isEdit ? setEditing(false) : onOpenChange(false))}>
              Cancel
            </Button>
            <Button type="submit" form="event-form" variant="org" loading={isSubmitting}>
              {isEdit ? 'Save event' : 'Add event'}
            </Button>
          </div>
        </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
