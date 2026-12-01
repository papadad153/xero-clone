import Link from "next/link";
import { Flash } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import { signIn, signUp } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const signup = f.get("mode") === "signup";
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-xl font-bold text-white">$</div>
          <h1 className="text-xl font-semibold">Supplier Payments</h1>
          <p className="text-sm text-slate-500">{signup ? "Create your team account" : "Sign in to continue"}</p>
        </div>
        <Flash error={f.error} ok={f.ok} />
        <form action={signup ? signUp : signIn} className="card space-y-4">
          {signup && (
            <div><label className="label">Full name</label><input name="full_name" className="input" required /></div>
          )}
          <div><label className="label">Email</label><input name="email" type="email" className="input" required autoComplete="email" /></div>
          <div><label className="label">Password</label><input name="password" type="password" className="input" required minLength={8} autoComplete={signup ? "new-password" : "current-password"} /></div>
          <button className="btn-primary w-full">{signup ? "Create account" : "Sign in"}</button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          {signup ? <Link href="/login" className="text-brand">Already have an account? Sign in</Link>
                  : <Link href="/login?mode=signup" className="text-brand">New team member? Create an account</Link>}
        </p>
      </div>
    </main>
  );
}
