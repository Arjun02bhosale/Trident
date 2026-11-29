import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarRange, ListTodo, Lock, NotebookPen, SearchX, Target, Video } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOrganisationMembers, useOrganisations } from '@/hooks/useOrganisations';
import { useOrgAccent } from '@/hooks/useOrgAccent';
import { organisationScope } from '@/api/scope';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { OrgGlyph } from '@/components/common/Brand';
import { EmptyState } from '@/components/common/EmptyState';
import { NotesPanel } from '@/components/workspace/NotesPanel';
import { CalendarPanel } from '@/components/workspace/CalendarPanel';
import { MeetingsTab } from '@/components/project-detail/MeetingsTab';
import { TasksTab } from '@/components/project-detail/TasksTab';
import { LeadsPanel } from '@/components/leads/LeadsPanel';

const TABS = ['notes', 'calendar', 'meetings', 'tasks', 'leads'];

/**
 * Organisation-level workspace: notes, calendar, meetings, todo and the lead tracker.
 * Admins of the organisation only — the API enforces this on every request; this page just
 * explains it instead of showing empty errors.
 */
export default function OrganisationWorkspacePage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'notes';
  const { isAdmin } = useAuth();
  const { data: orgs, isLoading } = useOrganisations();
  const org = orgs?.find((o) => o.slug === slug);
  const orgAdmin = org?.myRole === 'admin';
  useOrgAccent(org);

  const { data: members = [] } = useOrganisationMembers(org?._id, { enabled: orgAdmin });
  const admins = members.filter((m) => m.orgRole === 'admin');

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-10 w-full max-w-lg" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (!org || !orgAdmin) {
    // Not a member: same "not found" as a missing organisation, so other organisations stay invisible.
    return (
      <EmptyState
        className="mt-10"
        icon={org ? Lock : SearchX}
        title={org ? 'Only admins can open this workspace' : 'Organisation not found'}
        description={
          org
            ? `You’re a member of ${org.name}. Its notes, calendar, meetings, todo and leads are for organisation admins.`
            : 'It doesn’t exist, or you’re not a member of it.'
        }
        action={
          <Button asChild variant="outline">
            <Link to={isAdmin ? '/admin' : '/projects'}>Back to projects</Link>
          </Button>
        }
      />
    );
  }

  const scope = organisationScope(org, admins);
  const goTo = (t) => setParams({ tab: t }, { replace: true });

  return (
    <div className="space-y-6">
      <Link to={`/admin?org=${org.slug}`} className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {org.name} projects
      </Link>

      <header className="flex items-start gap-4">
        <OrgGlyph organisation={org} size="lg" className="hidden sm:inline-flex" />
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xl font-bold sm:text-4xl">
            {org.name}
            <Badge variant="org" className="font-sans">
              Admins only
            </Badge>
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            Organisation workspace — separate from project data, visible to the {admins.length || ''} admin
            {admins.length === 1 ? '' : 's'} of {org.name}.
          </p>
        </div>
      </header>

      <Tabs value={tab} onValueChange={goTo}>
        <TabsList>
          <TabsTrigger value="notes">
            <NotebookPen />
            Notes
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarRange />
            Calendar
          </TabsTrigger>
          <TabsTrigger value="meetings">
            <Video />
            Meetings
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <ListTodo />
            Todo
          </TabsTrigger>
          <TabsTrigger value="leads">
            <Target />
            Lead tracker
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notes">
          <NotesPanel scope={scope} />
        </TabsContent>
        <TabsContent value="calendar">
          <CalendarPanel scope={scope} />
        </TabsContent>
        <TabsContent value="meetings">
          <MeetingsTab scope={scope} />
        </TabsContent>
        <TabsContent value="tasks">
          <TasksTab scope={scope} />
        </TabsContent>
        <TabsContent value="leads">
          <LeadsPanel organisation={org} owners={admins} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
