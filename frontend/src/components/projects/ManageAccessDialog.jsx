import { useEffect, useMemo, useState } from 'react';
import { UserMinus } from 'lucide-react';
import { useUsers } from '@/hooks/useUsers';
import { useAssignUsers, useUnassignUser } from '@/hooks/useProjects';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MultiSelect } from '@/components/common/MultiSelect';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Tooltip } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

export function ManageAccessDialog({ open, onOpenChange, project }) {
  const { data: users = [] } = useUsers({ enabled: open });
  const assign = useAssignUsers();
  const unassign = useUnassignUser();
  const [toAdd, setToAdd] = useState([]);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    if (open) {
      setToAdd([]);
      setMembers(project?.assignedUsers || []);
    }
  }, [open, project]);

  const memberIds = useMemo(() => new Set(members.map((m) => m._id)), [members]);
  const options = useMemo(
    () =>
      users
        .filter((u) => !memberIds.has(u._id))
        .map((u) => ({
          value: u._id,
          label: u.name,
          description: u.role === 'admin' ? `${u.email} · admin` : u.email,
          prefix: <UserAvatar user={u} size="xs" />,
        })),
    [users, memberIds]
  );

  if (!project) return null;

  const handleAdd = async () => {
    try {
      const updated = await assign.mutateAsync({ id: project._id, userIds: toAdd });
      setMembers(updated.assignedUsers);
      setToAdd([]);
    } catch {
      /* toast shown */
    }
  };

  const handleRemove = async (userId) => {
    try {
      const updated = await unassign.mutateAsync({ id: project._id, userId });
      setMembers(updated.assignedUsers);
    } catch {
      /* toast shown */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Manage access</DialogTitle>
          <DialogDescription>
            People you add can open <span className="font-medium text-foreground">{project.name}</span> and edit its
            tasks, files and meetings.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="min-w-0 flex-1">
            <MultiSelect
              options={options}
              value={toAdd}
              onChange={setToAdd}
              placeholder="Add people"
              emptyText="Everyone already has access."
            />
          </div>
          <Button variant="org" onClick={handleAdd} disabled={!toAdd.length} loading={assign.isPending}>
            Give access
          </Button>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">
            Has access <span className="text-muted-foreground">({members.length})</span>
          </p>
          {members.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              Only admins can see this project right now.
            </p>
          ) : (
            <ul className="scrollbar-thin max-h-72 divide-y overflow-y-auto rounded-lg border">
              {members.map((m) => (
                <li key={m._id} className="flex items-center gap-3 px-3 py-2.5">
                  <UserAvatar user={m} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {m.name} {m.role === 'admin' && <Badge className="ml-1">Admin</Badge>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  </div>
                  <Tooltip content="Remove access">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${m.name}`}
                      disabled={unassign.isPending}
                      onClick={() => handleRemove(m._id)}
                    >
                      <UserMinus />
                    </Button>
                  </Tooltip>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
