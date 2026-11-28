import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/context/AuthContext';
import { useOrganisations } from '@/hooks/useOrganisations';
import { useUsers } from '@/hooks/useUsers';
import { useCreateProject, useUpdateProject } from '@/hooks/useProjects';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { MultiSelect } from '@/components/common/MultiSelect';
import { UserAvatar } from '@/components/common/UserAvatar';

const schema = z.object({
  name: z.string().trim().min(1, 'Give the project a name').max(120),
  clientName: z.string().trim().min(1, 'Enter the client’s name').max(120),
  organisation: z.string().min(1, 'Choose an organisation'),
  description: z.string().max(5000, 'Keep the description under 5000 characters'),
  assignedUserIds: z.array(z.string()),
});

/**
 * Create (admin) or edit (admin or member) a project.
 * Members can edit name, client and description; only admins can move organisations or pick members.
 */
export function ProjectFormDialog({ open, onOpenChange, project, defaultOrganisationId, onCreated }) {
  const { isAdmin } = useAuth();
  const isEdit = Boolean(project);
  const { data: orgsData } = useOrganisations();
  const orgs = orgsData || [];
  const firstOrgId = orgsData?.[0]?._id;
  const { data: users = [] } = useUsers({ enabled: isAdmin && open && !isEdit });
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!open) return;
    reset({
      name: project?.name ?? '',
      clientName: project?.clientName ?? '',
      organisation: project?.organisation?._id ?? defaultOrganisationId ?? firstOrgId ?? '',
      description: project?.description ?? '',
      assignedUserIds: [],
    });
  }, [open, project, defaultOrganisationId, firstOrgId, reset]);

  const memberOptions = useMemo(
    () =>
      users
        .filter((u) => u.role === 'user')
        .map((u) => ({
          value: u._id,
          label: u.name,
          description: u.email,
          prefix: <UserAvatar user={u} size="xs" />,
        })),
    [users]
  );

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        const data = { name: values.name, clientName: values.clientName, description: values.description };
        if (isAdmin && values.organisation !== project.organisation?._id) data.organisation = values.organisation;
        await updateProject.mutateAsync({ id: project._id, data });
      } else {
        const created = await createProject.mutateAsync(values);
        onCreated?.(created);
      }
      onOpenChange(false);
    } catch {
      /* toast shown by the mutation */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit project' : 'Create project'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Changes are visible to everyone on the project.' : 'Set up the project, then add tasks, files and meetings.'}
          </DialogDescription>
        </DialogHeader>

        <form id="project-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Project name" htmlFor="p-name" error={errors.name?.message} required>
              <Input id="p-name" autoFocus aria-invalid={Boolean(errors.name)} {...register('name')} />
            </Field>
            <Field label="Client name" htmlFor="p-client" error={errors.clientName?.message} required>
              <Input id="p-client" aria-invalid={Boolean(errors.clientName)} {...register('clientName')} />
            </Field>
          </div>

          {isAdmin && (
            <Field label="Organisation" htmlFor="p-org" error={errors.organisation?.message} required>
              <Select id="p-org" {...register('organisation')}>
                {orgs.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Description" htmlFor="p-desc" error={errors.description?.message}>
            <Textarea
              id="p-desc"
              rows={4}
              placeholder="What is this project about? Goals, scope, key dates…"
              {...register('description')}
            />
          </Field>

          {isAdmin && !isEdit && (
            <Field label="Give access to" htmlFor="p-members" hint="Admins can always open every project.">
              <Controller
                control={control}
                name="assignedUserIds"
                render={({ field }) => (
                  <MultiSelect
                    id="p-members"
                    options={memberOptions}
                    value={field.value || []}
                    onChange={field.onChange}
                    placeholder="Choose people"
                    emptyText="No users yet — add them in Team & access."
                  />
                )}
              />
            </Field>
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" variant="org" loading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Create project'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
