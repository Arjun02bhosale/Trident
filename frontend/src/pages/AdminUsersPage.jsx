import { useMemo, useState } from 'react';
import { MoreHorizontal, Pencil, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDeleteUser, useUsers } from '@/hooks/useUsers';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tooltip } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserAvatar } from '@/components/common/UserAvatar';
import { OrgDot } from '@/components/common/Brand';
import { EmptyState } from '@/components/common/EmptyState';
import { RowsSkeleton } from '@/components/common/Loaders';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { UserFormDialog } from '@/components/users/UserFormDialog';

const FILTERS = [
  { value: 'all', label: 'Everyone' },
  { value: 'user', label: 'Users' },
  { value: 'admin', label: 'Admins' },
];

function ProjectAccess({ user }) {
  if (user.role === 'admin') return <span className="text-sm text-muted-foreground">All projects</span>;
  if (!user.projects.length) return <span className="text-sm text-muted-foreground">No projects yet</span>;
  const shown = user.projects.slice(0, 3);
  const rest = user.projects.slice(3);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shown.map((p) => (
        <span key={p._id} className="inline-flex max-w-[180px] items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-xs font-medium">
          <OrgDot organisation={p.organisation} />
          <span className="truncate">{p.name}</span>
        </span>
      ))}
      {rest.length > 0 && (
        <Tooltip content={rest.map((p) => p.name).join(', ')}>
          <span className="cursor-default rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            +{rest.length} more
          </span>
        </Tooltip>
      )}
    </div>
  );
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const { data: users, isLoading } = useUsers();
  const deleteUser = useDeleteUser();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [formUser, setFormUser] = useState(undefined); // undefined = closed, null = create
  const [deleting, setDeleting] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users || []).filter(
      (u) =>
        (filter === 'all' || u.role === filter) &&
        (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    );
  }, [users, search, filter]);

  const counts = useMemo(
    () => ({
      all: users?.length ?? 0,
      user: users?.filter((u) => u.role === 'user').length ?? 0,
      admin: users?.filter((u) => u.role === 'admin').length ?? 0,
    }),
    [users]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Team &amp; access</h1>
          <p className="mt-1.5 text-muted-foreground">Add people and choose which projects each person can open.</p>
        </div>
        <Button onClick={() => setFormUser(null)}>
          <UserPlus />
          Add user
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border bg-card p-1 shadow-sm" role="tablist" aria-label="Filter by role">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                'focus-ring rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                filter === f.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {f.label} <span className="ml-1 tabular-nums opacity-70">{counts[f.value]}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            className="pl-9"
            aria-label="Search users"
          />
        </div>
      </div>

      {isLoading ? (
        <RowsSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={search ? 'No one matches that search' : 'No users yet'}
          description={search ? 'Try a different name or email.' : 'Add your first teammate and give them access to a project.'}
          action={
            !search && (
              <Button onClick={() => setFormUser(null)}>
                <UserPlus />
                Add user
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
          {/* Desktop table */}
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                <th className="px-5 py-3 font-medium">Person</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Organisations</th>
                <th className="px-5 py-3 font-medium">Project access</th>
                <th className="w-12 px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((u) => (
                <tr key={u._id} className="transition-colors hover:bg-muted/30">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <UserAvatar user={u} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {u.name}
                          {u._id === me?._id && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={u.role === 'admin' ? 'admin' : 'default'}>{u.role === 'admin' ? 'Admin' : 'User'}</Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-col gap-1">
                      {u.organisations.length ? (
                        u.organisations.map((o) => (
                          <span key={o._id} className="inline-flex items-center gap-1.5 text-xs">
                            <OrgDot organisation={o} />
                            {o.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <ProjectAccess user={u} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <RowMenu user={u} isSelf={u._id === me?._id} onEdit={setFormUser} onDelete={setDeleting} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile list */}
          <ul className="divide-y md:hidden">
            {filtered.map((u) => (
              <li key={u._id} className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <UserAvatar user={u} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{u.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <Badge variant={u.role === 'admin' ? 'admin' : 'default'}>{u.role === 'admin' ? 'Admin' : 'User'}</Badge>
                  <RowMenu user={u} isSelf={u._id === me?._id} onEdit={setFormUser} onDelete={setDeleting} />
                </div>
                <ProjectAccess user={u} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <UserFormDialog
        open={formUser !== undefined}
        onOpenChange={(o) => !o && setFormUser(undefined)}
        user={formUser || undefined}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="They’ll lose access to every project immediately and won’t be able to log in. Their tasks become unassigned."
        confirmLabel="Delete user"
        loading={deleteUser.isPending}
        onConfirm={() => deleteUser.mutateAsync(deleting._id)}
      />
    </div>
  );
}

function RowMenu({ user, isSelf, onEdit, onDelete }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => onEdit(user)}>
          <Pencil />
          Edit and set access
        </DropdownMenuItem>
        {!isSelf && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={() => onDelete(user)}>
              <Trash2 />
              Delete user
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
