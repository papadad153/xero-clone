# Yacht Luxe Ops — Task board, Leads & Supplier Payments

## Task board (`/tasks`) and Leads (`/leads`)
- Kanban board: **To do → Doing → Done** (drag & drop or ← → on hover); cards show priority, owner, due date, team and client.
- Filters: owner (Everyone / My tasks / each team member / Unassigned), team (Sales / Operations), priority, search.
- Live updates: changes by teammates appear automatically (Supabase Realtime).
- **New lead** creates the lead and procedure steps 2–12 as tasks automatically:
  2 contact within 5 min (due = lead time + 5 min) · 3 quotations · 4 soft-book yacht · 5 client group chat (+65 8879 3609) ·
  6 billing info to COO · 7 invoice · 8 receipt · 9 confirm charter (default due: 6 pm the day before charter) ·
  10 order add-ons · 11 collect vendor invoices → record in Bills · 12 file to revenue table & invoices folder.
- "Next step only" shows just each lead's next open step in To do, so the board stays clean.
- Changing a lead's sales rep or COO owner reassigns their open steps.
- Steps link out to WhatsApp Web, the quotation sheet, revenue table and invoices folder.

---

# Supplier Payments (Xero-style AP) → UOB Infinity

Record supplier bills, approve them, and pay everything outstanding with **one click**: the app builds a locked payment batch and downloads an Excel file you upload to **UOB Infinity → Pay & Transfer → Upload Bulk Files**.

**Stack:** Next.js 15 (App Router) · Supabase (Postgres, Auth, RLS) · Tailwind · ExcelJS · Vercel

## Workflow
1. **Suppliers** – bank BIC + account number (entered twice to avoid typos).
2. **Bills** – enter invoice; staff submit, approvers approve (bulk approve supported).
3. **Pay suppliers** – all approved unpaid bills pre-ticked → *Create batch & download UOB Excel*.
4. Upload in UOB Infinity, check total/count, approve there.
5. Back in the app → batch → **Mark as paid**. Bills become *Paid*. A bounced payment can be marked *Failed* and the bill returns to the pay list.

## Built-in correctness (enforced in the database)
- Duplicate supplier invoice numbers are rejected.
- Only **approved** bills can be paid; a bill can only be in **one open batch** (no double payment).
- Payment amount can never exceed the outstanding balance; amounts are stored as `numeric(14,2)` and summed in integer cents.
- Bank details are **snapshotted** into each payment — later supplier edits don't change a downloaded file.
- Downloaded batches are locked; re-downloads produce the identical file.
- Control total and row count are re-checked before every file is generated.
- `Paid` status is set only by the system; bill amounts lock once paid.
- Full **audit log** of every change (who / when / what).

## Team access & roles
First person to sign up becomes **admin**. Others sign up and appear as *pending* until an admin assigns a role in **Settings → Team**:
`staff` (enter + pay runs) · `approver` (approve bills, mark paid/failed) · `admin` (settings + team).

## UOB file format — check once before going live
Column layout lives in **`lib/uob-format.ts`** (`UOB_COLUMNS`). Download the FAST/GIRO bulk payment template from your UOB Infinity account and adjust that array if the column order/headers differ. Nothing else needs changing.

## Database
- Supabase project: `xero-clone` (ref `mfinawchdtvlwrwyewrq`, Singapore).
- Schema: `supabase/migrations/0001_init.sql`, `0002_tasks_and_leads.sql` (both applied).
- Tables: `profiles`, `company_settings`, `suppliers`, `bills`, `payment_batches`, `payments`, `audit_log`.
- RPCs: `create_payment_batch`, `export_payment_batch`, `mark_batch_paid`, `cancel_payment_batch`, `mark_payment_failed`.

## Deploy to Vercel
1. Import this GitHub repo in Vercel (framework auto-detected).
2. Add env vars (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Deploy. Then in Supabase → Authentication → URL Configuration set **Site URL** to your Vercel URL and add `https://<your-app>.vercel.app/auth/callback` to Redirect URLs.

## Local dev
```bash
npm install
cp .env.example .env.local
npm run dev
```
