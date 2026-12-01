import { Nav } from "@/components/Nav";
import { getSessionProfile, isMember } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSessionProfile();

  if (!isMember(profile)) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="card max-w-md text-center">
          <h1 className="mb-2 text-lg font-semibold">Waiting for access</h1>
          <p className="mb-4 text-sm text-slate-500">
            You are signed in as <b>{user.email}</b>. An admin needs to grant you access in Settings → Team.
          </p>
          <form action={signOut}><button className="btn-secondary">Sign out</button></form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white">
      <header className="print:hidden sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex flex-wrap items-center gap-6">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />Yacht Luxe Ops
            </span>
            <Nav />
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span>{profile?.full_name || user.email} · <span className="capitalize">{profile?.role}</span></span>
            <form action={signOut}><button className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-10 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
