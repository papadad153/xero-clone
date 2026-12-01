import { SOURCES, STAGES } from "@/lib/tasks";
import type { Deal, Member } from "@/lib/types";

export function LeadForm({ deal, members, action, nowSg, currentUserId }: {
  deal?: Deal; members: Member[]; action: (fd: FormData) => void; nowSg?: string; currentUserId: string;
}) {
  const opt = members.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>);
  return (
    <form action={action} className="card grid gap-5 md:grid-cols-2">
      {deal && <input type="hidden" name="id" value={deal.id} />}
      <div><label className="label">Client name *</label><input name="client_name" className="input" required defaultValue={deal?.client_name} /></div>
      <div><label className="label">Phone / WhatsApp</label><input name="client_phone" className="input" defaultValue={deal?.client_phone ?? ""} placeholder="+65 …" /></div>
      <div><label className="label">Email</label><input name="client_email" type="email" className="input" defaultValue={deal?.client_email ?? ""} /></div>
      {deal ? (
        <div><label className="label">Stage</label>
          <select name="stage" className="input" defaultValue={deal.stage}>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></div>
      ) : (
        <div><label className="label">Lead source *</label>
          <select name="source" className="input" defaultValue="lead_connector">{SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></div>
      )}
      {!deal && (
        <div><label className="label">Lead received (SG time)</label>
          <input name="lead_received_at" type="datetime-local" className="input" defaultValue={nowSg} />
          <p className="mt-1 text-xs text-slate-400">The 5-minute contact deadline counts from here.</p></div>
      )}
      <div><label className="label">Charter date</label><input name="charter_date" type="date" className="input" defaultValue={deal?.charter_date ?? ""} /></div>
      <div><label className="label">Yacht</label><input name="yacht" className="input" defaultValue={deal?.yacht ?? ""} /></div>
      <div><label className="label">Guests (pax)</label><input name="pax" type="number" min={1} className="input" defaultValue={deal?.pax ?? ""} /></div>
      <div><label className="label">Sales rep on duty</label>
        <select name="sales_rep_id" className="input" defaultValue={deal ? deal.sales_rep_id ?? "" : currentUserId}><option value="">Unassigned</option>{opt}</select></div>
      <div><label className="label">COO team owner</label>
        <select name="coo_owner_id" className="input" defaultValue={deal?.coo_owner_id ?? ""}><option value="">Unassigned</option>{opt}</select></div>
      <div className="md:col-span-2"><label className="label">Notes</label><textarea name="notes" rows={2} className="input" defaultValue={deal?.notes ?? ""} /></div>
      <div className="md:col-span-2 flex justify-end"><button className="btn-primary">{deal ? "Save lead" : "Create lead + procedure tasks"}</button></div>
    </form>
  );
}
