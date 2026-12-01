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
    <div className="min-h-screen">
      <header className="bg-brand">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-lg font-semibold text-white">Supplier Payments</span>
            <Nav />
          </div>
          <div className="flex items-center gap-3 text-sm text-white/80">
            <span>{profile?.full_name || user.email} · <span className="capitalize">{profile?.role}</span></span>
            <form action={signOut}><button className="rounded-md border border-white/30 px-2 py-1 text-xs text-white hover:bg-white/10">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}
