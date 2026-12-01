import { getSessionProfile, isAdmin } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import type { CompanySettings, Profile } from "@/lib/types";
import { saveSettings, setRole } from "./actions";

const ROLE_HELP: Record<string, string> = {
  pending: "No access",
  staff: "Add suppliers & bills, create batches, download files",
  approver: "Staff + approve bills, mark batches paid/failed",
  admin: "Approver + settings and team",
};

export default async function SettingsPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const { supabase, profile, user } = await getSessionProfile();
  const admin = isAdmin(profile);
  const [{ data: settings }, { data: team }] = await Promise.all([
    supabase.from("company_settings").select("*").single(),
    supabase.from("profiles").select("id,email,full_name,role").order("created_at"),
  ]);
  const s = settings as CompanySettings;

  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader title="Settings" />
      <Flash error={f.error} ok={f.ok} />

      <form action={saveSettings} className="card grid gap-4 md:grid-cols-2">
        <h2 className="md:col-span-2 font-semibold">Company &amp; UOB debit account</h2>
        <fieldset disabled={!admin} className="contents">
          <div className="md:col-span-2"><label className="label">Company name</label><input name="company_name" className="input" defaultValue={s.company_name} required /></div>
          <div><label className="label">UOB Infinity company ID</label><input name="uob_company_id" className="input" defaultValue={s.uob_company_id ?? ""} /></div>
          <div><label className="label">Default payment method</label>
            <select name="default_payment_method" className="input" defaultValue={s.default_payment_method}><option>GIRO</option><option>FAST</option></select></div>
          <div><label className="label">UOB account no. to debit (10 digits)</label>
            <input name="originating_account_number" className="input font-mono" pattern="[0-9\s-]{10,13}" defaultValue={s.originating_account_number ?? ""} /></div>
          <div><label className="label">Confirm account no.</label>
            <input name="originating_account_number_confirm" className="input font-mono" autoComplete="off" defaultValue={s.originating_account_number ?? ""} /></div>
          <div className="md:col-span-2"><label className="label">Account name</label><input name="originating_account_name" className="input" defaultValue={s.originating_account_name ?? ""} /></div>
          {admin && <div className="md:col-span-2 flex justify-end"><button className="btn-primary">Save settings</button></div>}
        </fieldset>
        {!admin && <p className="md:col-span-2 text-sm text-slate-500">Only admins can edit settings.</p>}
      </form>

      <div className="card p-0">
        <div className="px-5 py-3">
          <h2 className="font-semibold">Team</h2>
          <p className="text-sm text-slate-500">Team members sign up on the login page, then an admin gives them a role here.</p>
        </div>
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
          <tbody>
            {((team ?? []) as Profile[]).map((m) => (
              <tr key={m.id}>
                <td>{m.full_name || "—"}</td><td>{m.email}</td>
                <td>
                  {admin && m.id !== user.id ? (
                    <form action={setRole} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <select name="role" defaultValue={m.role} className="input w-36 py-1">
                        {Object.keys(ROLE_HELP).map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <button className="btn-secondary btn-sm">Save</button>
                    </form>
                  ) : <span className="capitalize">{m.role}{m.id === user.id && " (you)"}</span>}
                </td>
                <td className="text-xs text-slate-500">{ROLE_HELP[m.role]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
