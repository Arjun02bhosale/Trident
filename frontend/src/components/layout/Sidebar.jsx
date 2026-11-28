import { useMemo } from 'react';
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { FolderKanban, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOrganisations } from '@/hooks/useOrganisations';
import { useProjects } from '@/hooks/useProjects';
import { Logo, OrgGlyph } from '@/components/common/Brand';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

function NavItem({ to, active, icon, children, count }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'focus-ring group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
        active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count !== undefined && (
        <span className={cn('text-xs tabular-nums', active ? 'text-foreground' : 'text-muted-foreground')}>{count}</span>
      )}
    </Link>
  );
}

function SectionLabel({ children }) {
  return <p className="px-2.5 pb-1.5 pt-5 text-xs font-medium text-muted-foreground/80">{children}</p>;
}

export function SidebarContent() {
  const { user, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const { data: orgs, isLoading: orgsLoading } = useOrganisations();
  const { data: projects } = useProjects();

  const counts = useMemo(() => {
    const map = {};
    (projects || []).forEach((p) => {
      const id = p.organisation?._id;
      map[id] = (map[id] || 0) + 1;
    });
    return map;
  }, [projects]);

  const activeOrgSlug = pathname === '/admin' ? params.get('org') || orgs?.[0]?.slug : null;
  const visibleOrgs = isAdmin ? orgs : orgs?.filter((o) => counts[o._id]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Link to="/" className="focus-ring rounded-lg">
          <Logo />
        </Link>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {!isAdmin && (
          <NavItem
            to="/projects"
            active={pathname === '/projects'}
            icon={<FolderKanban className="size-[18px]" />}
            count={projects?.length}
          >
            My projects
          </NavItem>
        )}

        <SectionLabel>Organisations</SectionLabel>
        <div className="space-y-0.5">
          {orgsLoading &&
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="mx-2.5 my-2 h-6 w-[85%]" />)}
          {visibleOrgs?.map((org) => (
            <NavItem
              key={org._id}
              to={isAdmin ? `/admin?org=${org.slug}` : `/projects#${org.slug}`}
              active={activeOrgSlug === org.slug}
              icon={<OrgGlyph organisation={org} size="sm" />}
              count={counts[org._id] ?? 0}
            >
              {org.name}
            </NavItem>
          ))}
          {!isAdmin && visibleOrgs?.length === 0 && (
            <p className="px-2.5 py-2 text-xs text-muted-foreground">You’ll see organisations here once you’re added to a project.</p>
          )}
        </div>

        {isAdmin && (
          <>
            <SectionLabel>Administration</SectionLabel>
            <NavLink
              to="/admin/users"
              className={({ isActive }) =>
                cn(
                  'focus-ring flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                )
              }
            >
              <Users className="size-[18px]" />
              Team &amp; access
            </NavLink>
          </>
        )}
      </nav>

      <div className="border-t p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
          <UserAvatar user={user} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
