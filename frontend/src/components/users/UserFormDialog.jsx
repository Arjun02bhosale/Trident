import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOrganisations } from '@/hooks/useOrganisations';
import { useProjects } from '@/hooks/useProjects';
import { useCreateUser, useUpdateUser } from '@/hooks/useUsers';
import { orgTheme } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { MultiSelect } from '@/components/common/MultiSelect';
import { OrgDot, OrgGlyph } from '@/components/common/Brand';

const makeSchema = (isEdit) =>
  z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().min(1, 'Enter an email').email('Enter a valid email address'),
    password: isEdit
      ? z.union([z.literal(''), z.string().min(8, 'Password must be at least 8 characters')])
      : z.string().min(8, 'Password must be at least 8 characters'),
    role: z.enum(['admin', 'user']),
    organisations: z.array(z.string()),
    projectIds: z.array(z.string()),
  });

export function UserFormDialog({ open, onOpenChange, user }) {
  const isEdit = Boolean(user);
  const { user: me } = useAuth();
  const isSelf = isEdit && user._id === me?._id;
  const { data: orgs = [] } = useOrganisations();
  const { data: projects = [] } = useProjects(undefined, { enabled: open });
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(makeSchema(isEdit)) });

  useEffect(() => {
    if (!open) return;
    reset({
      name: user?.name ?? '',
      email: user?.email ?? '',
      password: '',
      role: user?.role ?? 'user',
      organisations: user?.organisations?.map((o) => o._id) ?? [],
      projectIds: user?.projects?.map((p) => p._id) ?? [],
    });
  }, [open, user, reset]);

  const role = watch('role');

  const projectOptions = useMemo(
    () =>
      [...projects]
        .sort((a, b) => (a.organisation?.order ?? 0) - (b.organisation?.order ?? 0) || a.name.localeCompare(b.name))
        .map((p) => ({
          value: p._id,
          label: p.name,
          description: p.clientName,
          group: p.organisation?.name,
          prefix: <OrgDot organisation={p.organisation} />,
        })),
    [projects]
  );

  const onSubmit = async (values) => {
    const data = { ...values };
    if (isEdit && !data.password) delete data.password;
    try {
      if (isEdit) await updateUser.mutateAsync({ id: user._id, data });
      else await createUser.mutateAsync(data);
      onOpenChange(false);
    } catch {
      /* toast shown */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${user.name}` : 'Add a user'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update their details, role and which projects they can open.'
              : 'They’ll log in with this email and password. Share the password with them directly.'}
          </DialogDescription>
        </DialogHeader>

        <form id="user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="u-name" error={errors.name?.message} required>
              <Input id="u-name" autoFocus aria-invalid={Boolean(errors.name)} {...register('name')} />
            </Field>
            <Field label="Email" htmlFor="u-email" error={errors.email?.message} required>
              <Input id="u-email" type="email" autoComplete="off" aria-invalid={Boolean(errors.email)} {...register('email')} />
            </Field>
            <Field
              label={isEdit ? 'New password' : 'Password'}
              htmlFor="u-pass"
              error={errors.password?.message}
              hint={isEdit ? 'Leave blank to keep the current password.' : 'At least 8 characters.'}
              required={!isEdit}
            >
              <Input
                id="u-pass"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
            </Field>
            <Field
              label="Role"
              htmlFor="u-role"
              hint={isSelf ? 'You can’t change your own role.' : role === 'admin' ? 'Admins can see and manage everything.' : 'Users only see projects you give them.'}
            >
              <Select id="u-role" disabled={isSelf} {...register('role')}>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </Select>
            </Field>
          </div>

          <div className="space-y-1.5">
            <Label>Organisations</Label>
            <Controller
              control={control}
              name="organisations"
              render={({ field }) => (
                <div className="grid gap-2 sm:grid-cols-3">
                  {orgs.map((org) => {
                    const checked = field.value?.includes(org._id);
                    return (
                      <button
                        key={org._id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() =>
                          field.onChange(checked ? field.value.filter((id) => id !== org._id) : [...(field.value || []), org._id])
                        }
                        style={{ '--tile': orgTheme(org).hsl }}
                        className={cn(
                          'focus-ring flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors',
                          checked ? 'border-[hsl(var(--tile))] bg-[hsl(var(--tile)/0.08)]' : 'hover:bg-accent'
                        )}
                      >
                        <OrgGlyph organisation={org} size="sm" />
                        <span className="min-w-0 flex-1 truncate">{org.name}</span>
                        {checked && <Check className="size-4 text-[hsl(var(--tile))]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            />
            <p className="text-xs text-muted-foreground">Giving access to a project adds its organisation automatically.</p>
          </div>

          {role !== 'admin' && (
            <Field label="Project access" htmlFor="u-projects">
              <Controller
                control={control}
                name="projectIds"
                render={({ field }) => (
                  <MultiSelect
                    id="u-projects"
                    options={projectOptions}
                    value={field.value || []}
                    onChange={field.onChange}
                    placeholder="Choose projects"
                    emptyText="No projects yet."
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
          <Button type="submit" form="user-form" loading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Add user'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
