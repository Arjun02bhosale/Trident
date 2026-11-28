import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, FileText, LayoutDashboard, ListTodo, Lock, MoreHorizontal, Pencil, SearchX, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useProject } from '@/hooks/useProjects';
import { useOrgAccent } from '@/hooks/useOrgAccent';
import { formatDate } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { OrgGlyph } from '@/components/common/Brand';
import { AvatarStack } from '@/components/common/UserAvatar';
import { EmptyState } from '@/components/common/EmptyState';
import { useProjectActions } from '@/components/projects/useProjectActions';
import { OverviewTab } from '@/components/project-detail/OverviewTab';
import { TasksTab } from '@/components/project-detail/TasksTab';
import { FilesTab } from '@/components/project-detail/FilesTab';
import { MeetingsTab } from '@/components/project-detail/MeetingsTab';

const TABS = ['overview', 'tasks', 'files', 'meetings'];

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <Skeleton className="h-10 w-full max-w-md" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-xl lg:col-span-2" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview';

  const { data: project, isLoading, error } = useProject(id);
  useOrgAccent(project?.organisation?.slug);

  const actions = useProjectActions({
    onDeleted: (p) => navigate(`/admin?org=${p.organisation?.slug || ''}`, { replace: true }),
  });

  const backTo = isAdmin ? `/admin?org=${project?.organisation?.slug || ''}` : '/projects';
  const backLabel = isAdmin ? project?.organisation?.name || 'Projects' : 'My projects';
  const goTo = (t) => setParams({ tab: t }, { replace: true });

  if (isLoading) return <DetailSkeleton />;

  if (error || !project) {
    const status = error?.response?.status;
    return (
      <EmptyState
        className="mt-10"
        icon={status === 403 ? Lock : SearchX}
        title={status === 403 ? 'You don’t have access to this project' : 'Project not found'}
        description={
          status === 403
            ? 'Ask an admin to add you to the project.'
            : 'It may have been deleted, or the link is wrong.'
        }
        action={
          <Button asChild variant="outline">
            <Link to={isAdmin ? '/admin' : '/projects'}>Back to projects</Link>
          </Button>
        }
      />
    );
  }

  const counts = {
    tasks: project.taskStats?.total ?? 0,
    files: project.fileCount ?? 0,
    meetings: project.upcomingMeetings ?? 0,
  };

  return (
    <div className="space-y-6">
      <Link to={backTo} className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      <header className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <OrgGlyph organisation={project.organisation} size="lg" className="hidden sm:inline-flex" />
          <div className="min-w-0">
            <h1 className="break-words text-3xl font-bold sm:text-4xl">{project.name}</h1>
            <p className="mt-1.5 text-muted-foreground">
              For <span className="font-medium text-foreground">{project.clientName}</span> in{' '}
              <span className="font-medium text-org">{project.organisation?.name}</span>, created {formatDate(project.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <AvatarStack users={project.assignedUsers} max={5} />
          <Button variant="outline" onClick={() => actions.onEdit(project)}>
            <Pencil />
            Edit
          </Button>
          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More project actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => actions.onManageAccess(project)}>
                  <UserPlus />
                  Manage access
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => actions.onDelete(project)}>
                  <Trash2 />
                  Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      <Tabs value={tab} onValueChange={goTo}>
        <TabsList>
          <TabsTrigger value="overview">
            <LayoutDashboard />
            Overview
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <ListTodo />
            Tasks
            <Count n={counts.tasks} />
          </TabsTrigger>
          <TabsTrigger value="files">
            <FileText />
            Files
            <Count n={counts.files} />
          </TabsTrigger>
          <TabsTrigger value="meetings">
            <CalendarDays />
            Meetings
            <Count n={counts.meetings} />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab
            project={project}
            onEdit={() => actions.onEdit(project)}
            onManageAccess={() => actions.onManageAccess(project)}
            onGoTo={goTo}
          />
        </TabsContent>
        <TabsContent value="tasks">
          <TasksTab project={project} />
        </TabsContent>
        <TabsContent value="files">
          <FilesTab project={project} />
        </TabsContent>
        <TabsContent value="meetings">
          <MeetingsTab project={project} />
        </TabsContent>
      </Tabs>

      {actions.dialogs}
    </div>
  );
}

function Count({ n }) {
  if (!n) return null;
  return <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-semibold tabular-nums text-muted-foreground">{n}</span>;
}
