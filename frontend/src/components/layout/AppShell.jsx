import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Dialog, DialogTitle, SheetContent } from '@/components/ui/dialog';
import { SidebarContent } from './Sidebar';
import { Topbar } from './Topbar';
import { ProjectGridSkeleton } from '@/components/common/Loaders';

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMobileOpen(false), [location.pathname, location.search]);

  return (
    <div className="min-h-dvh lg:pl-[264px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent aria-describedby={undefined}>
          <DialogTitle className="sr-only">Navigation</DialogTitle>
          <SidebarContent />
        </SheetContent>
      </Dialog>

      <Topbar onMenu={() => setMobileOpen(true)} />

      <main className="mx-auto w-full max-w-[1400px] px-4 pb-20 pt-6 sm:px-6 lg:px-10 lg:pt-8">
        <Suspense fallback={<ProjectGridSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
