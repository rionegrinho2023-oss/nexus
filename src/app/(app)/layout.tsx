import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/page-header";
import { Sidebar } from "@/components/app/sidebar";
import { UserFooter } from "@/components/app/user-footer";
import { getCurrentProfile } from "@/lib/data/account";
import { getCurrentUser, isCurrentUserAdmin } from "@/lib/auth/dal";

async function SidebarWithUser() {
  const user = await getCurrentUser();
  if (!user) return <Sidebar isAdmin={false} />;
  const [isAdmin, profile] = await Promise.all([isCurrentUserAdmin(), getCurrentProfile()]);
  return <Sidebar isAdmin={isAdmin} footer={<UserFooter name={profile?.full_name ?? ""} email={user.email} isAdmin={isAdmin} />} />;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Suspense fallback={<Sidebar isAdmin={false} />}>
        <SidebarWithUser />
      </Suspense>
      <main id="conteudo" className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </div>
      </main>
    </div>
  );
}
