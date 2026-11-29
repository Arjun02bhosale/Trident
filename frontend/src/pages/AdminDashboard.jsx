import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FolderKanban, FolderPlus, Plus, Search, Target } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOrganisations } from '@/hooks/useOrganisations';
import { useProjects } from '@/hooks/useProjects';
import { useOrgAccent } from '@/hooks/useOrgAccent';
import { orgTheme } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { OrgGlyph } from '@/components/common/Brand';
import { EmptyState } from '@/components/common/EmptyState';
import { ProjectGridSkeleton } from '@/components/common/Loaders';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { ProjectFormDialog } from '@/components/projects/ProjectFormDialog';
import { useProjectActions } from '@/components/projects/useProjectActions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

function OrgSwitcher({ orgs, activeSlug, counts, onSelect }) {
  return (
    <div role="tablist" aria-label="Organisations" className="grid gap-3 sm:grid-cols-3">
      {orgs.map((org) => {
        const active = org.slug === activeSlug;
        const theme = orgTheme(org);
        return (
          <button
            key={org._id}
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(org.slug)}
            style={{ '--tile': theme.hsl }}
            className={cn(
              'focus-ring flex items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all duration-200',
              active
                ? 'border-[hsl(var(--tile))] shadow-lift [box-shadow:inset_0_0_0_1px_hsl(var(--tile)),0_16px_40px_-12px_hsl(var(--tile)/0.35)]'
                : 'shadow-soft hover:border-[hsl(var(--tile)/0.5)]'
            )}
          >
            <OrgGlyph organisation={org} size="md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-base font-semibold">{org.name}</span>
              <span className="block text-xs text-muted-foreground">
                {counts[org._id] ?? 0} {counts[org._id] === 1 ? 'project' : 'projects'} ·{' '}
                {org.myRole === 'admin' ? 'Admin' : 'Member'}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const actions = useProjectActions();

  const { isOrgAdmin } = useAuth();
  const { data: orgs, isLoading: orgsLoading } = useOrganisations();
  const org = orgs?.find((o) => o.slug === params.get('org')) || orgs?.[0];
  const orgAdmin = isOrgAdmin(org?._id);
  useOrgAccent(org);

  const { data: allProjects } = useProjects();
  const { data: projects, isLoading } = useProjects(org?._id, { enabled: Boolean(org) });

  const counts = useMemo(() => {
    const map = {};
    (allProjects || []).forEach((p) => {
      map[p.organisation?._id] = (map[p.organisation?._id] || 0) + 1;
    });
    return map;
  }, [allProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects || [];
    return (projects || []).filter(
      (p) => p.name.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const summary = useMemo(() => {
    const list = projects || [];
    const openTasks = list.reduce((n, p) => n + (p.taskStats.total - p.taskStats.completed), 0);
    const people = new Set(list.flatMap((p) => p.assignedUsers.map((u) => u._id))).size;
    return { openTasks, people };
  }, [projects]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">Projects</h1>
        <p className="mt-1.5 text-muted-foreground">Pick an organisation to see and manage its projects.</p>
      </div>

      {orgsLoading ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[74px] rounded-xl" />
          ))}
        </div>
      ) : (
        <OrgSwitcher
          orgs={orgs || []}
          activeSlug={org?.slug}
          counts={counts}
          onSelect={(slug) => {
            setSearch('');
            setParams({ org: slug });
          }}
        />
      )}

      {org && (
        <section aria-labelledby="org-heading" className="space-y-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <h2 id="org-heading" className="flex flex-wrap items-center gap-2 text-2xl font-bold">
                {org.name}
                <Badge variant={orgAdmin ? 'org' : 'outline'} className="font-sans">
                  {orgAdmin ? 'You’re an admin' : 'You’re a member'}
                </Badge>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {projects ? (
                  <>
                    {projects.length} {projects.length === 1 ? 'project' : 'projects'}, {summary.openTasks} open{' '}
                    {summary.openTasks === 1 ? 'task' : 'tasks'}, {summary.people}{' '}
                    {summary.people === 1 ? 'person' : 'people'} with access
                  </>
                ) : (
                  'Loading…'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search projects or clients"
                  className="pl-9"
                  aria-label="Search projects"
                />
              </div>
              {orgAdmin && (
                <>
                  <Button variant="outline" asChild>
                    <Link to={`/organisations/${org.slug}?tab=notes`}>
                      <FolderKanban />
                      Workspace
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link to={`/organisations/${org.slug}?tab=leads`}>
                      <Target />
                      Leads
                    </Link>
                  </Button>
                  <Button variant="org" onClick={() => setCreateOpen(true)}>
                    <Plus />
                    Create project
                  </Button>
                </>
              )}
            </div>
          </div>

          {isLoading ? (
            <ProjectGridSkeleton />
          ) : filtered.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((project) => (
                <ProjectCard
                  key={project._id}
                  project={project}
                  onEdit={actions.onEdit}
                  onManageAccess={project.myRole === 'admin' ? actions.onManageAccess : undefined}
                  onDelete={orgAdmin ? actions.onDelete : undefined}
                />
              ))}
            </div>
          ) : search ? (
            <EmptyState
              icon={Search}
              title="No matching projects"
              description={`Nothing in ${org.name} matches “${search}”. Try a project or client name.`}
              action={
                <Button variant="outline" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={FolderPlus}
              title={orgAdmin ? `${org.name} has no projects yet` : `No projects for you in ${org.name} yet`}
              description={
                orgAdmin
                  ? 'Create the first one, then give your team access to it.'
                  : 'An admin of this organisation needs to add you to a project.'
              }
              action={
                orgAdmin && (
                  <Button variant="org" onClick={() => setCreateOpen(true)}>
                    <Plus />
                    Create project
                  </Button>
                )
              }
            />
          )}
        </section>
      )}

      {orgAdmin && <ProjectFormDialog open={createOpen} onOpenChange={setCreateOpen} defaultOrganisationId={org?._id} />}
      {actions.dialogs}
    </div>
  );
}
