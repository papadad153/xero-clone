import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { sgToday } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import { PayRun, type PayableBill } from "@/components/PayRun";

export default async function PayPage() {
  const { supabase } = await getSessionProfile();
  const today = sgToday();
  const [{ data: bills }, { data: open }, { data: settings }] = await Promise.all([
    supabase.from("bills")
      .select("id,bill_number,due_date,balance,suppliers(name,account_number,bank_bic,payment_method,is_active,bank_complete)")
      .eq("status", "approved").gt("balance", 0).order("due_date"),
    supabase.from("payments").select("bill_id").in("status", ["pending", "exported"]),
    supabase.from("company_settings").select("originating_account_number").single(),
  ]);
  const inBatch = new Set((open ?? []).map((p) => p.bill_id));
  type Sup = { name: string; account_number: string; bank_bic: string; payment_method: string; is_active: boolean; bank_complete: boolean };
  const payable: (PayableBill & { active: boolean; bankOk: boolean })[] = (bills ?? [])
    .filter((b) => !inBatch.has(b.id))
    .map((b) => {
      const s = b.suppliers as unknown as Sup;
      return { id: b.id, bill_number: b.bill_number, due_date: b.due_date, balance: String(b.balance),
        supplier: s.name, account: s.account_number, bic: s.bank_bic, method: s.payment_method, overdue: b.due_date < today, active: s.is_active, bankOk: s.bank_complete };
    });
  const blocked = [...new Set(payable.filter((b) => b.active && !b.bankOk).map((b) => b.supplier))];
  const payableOk = payable.filter((b) => b.active && b.bankOk);
  const ready = !!settings?.originating_account_number;

  return (
    <>
      <PageHeader title="Pay suppliers" sub="All approved, unpaid bills. Untick anything you don't want to pay now." />
      {!ready && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Set your 10-digit UOB debit account in <Link className="font-semibold underline" href="/settings">Settings</Link> first.
        </div>
      )}
      {inBatch.size > 0 && (
        <p className="mb-4 text-sm text-slate-500">{inBatch.size} bill(s) are already in an open batch — see <Link className="text-brand" href="/batches">Payment batches</Link>.</p>
      )}
      {blocked.length > 0 && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Cannot pay yet — bank details missing for: <b>{blocked.join(", ")}</b>. Add them under <Link className="font-semibold underline" href="/suppliers">Suppliers</Link>.
        </div>
      )}
      {payableOk.length === 0 ? <Empty>Nothing to pay. Approved bills will appear here.</Empty> : <PayRun bills={payableOk} today={today} ready={ready} />}
      <div className="mt-6 rounded-md bg-white p-4 text-sm text-slate-600">
        <b>How it works:</b> 1) Click the button — a locked batch is created and the UOB Excel downloads. 2) UOB Infinity → Pay &amp; Transfer → Upload Bulk Files → upload the file and approve. 3) Back here, open the batch and click <i>Mark as paid</i>.
      </div>
    </>
  );
}
