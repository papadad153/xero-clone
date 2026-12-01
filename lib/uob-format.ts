import ExcelJS from "exceljs";
import { centsToString, toCents } from "@/lib/format";
import type { Batch, CompanySettings, Payment } from "@/lib/types";

/**
 * UOB Infinity bulk payment (SG FAST/GIRO) Excel layout.
 *
 * ⚠️  Before the first live run, compare this column list with the bulk-payment
 *     Excel/CSV template you download from UOB Infinity
 *     (Pay & Transfer → Upload Bulk Files → template for "FAST/GIRO Payment").
 *     If UOB's order or headers differ, edit ONLY this array — the rest of the
 *     app (validation, totals, download) adapts automatically.
 */
type Ctx = { batch: Batch; settings: CompanySettings };
type Column = { header: string; width: number; value: (p: Payment, ctx: Ctx) => string | number; numeric?: boolean };

const ddmmyyyy = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

export const UOB_COLUMNS: Column[] = [
  { header: "Payment Type", width: 14, value: (p) => p.payment_method },
  { header: "Value Date (DD/MM/YYYY)", width: 22, value: (_p, c) => ddmmyyyy(c.batch.value_date) },
  { header: "Debit Account No", width: 18, value: (_p, c) => c.batch.originating_account_number ?? "" },
  { header: "Beneficiary Name", width: 40, value: (p) => p.payee_name },
  { header: "Beneficiary Bank BIC", width: 22, value: (p) => p.payee_bank_bic },
  { header: "Beneficiary Account No", width: 24, value: (p) => p.payee_account_number },
  { header: "Amount (SGD)", width: 16, value: (p) => Number(centsToString(toCents(p.amount))), numeric: true },
  { header: "Purpose Code", width: 14, value: () => "SUPP" },
  { header: "Payment Reference", width: 26, value: (p) => p.payment_reference },
  { header: "Beneficiary Email (Advice)", width: 32, value: (p) => p.payee_email ?? "" },
];

/** Checks every row before a file is produced. Any error blocks the download. */
export function validateForUob(payments: Payment[], ctx: Ctx): string[] {
  const errors: string[] = [];
  if (!ctx.batch.originating_account_number || !/^\d{10}$/.test(ctx.batch.originating_account_number))
    errors.push("UOB debit account must be a 10-digit UOB account (Settings).");
  if (payments.length === 0) errors.push("Batch has no payments.");
  for (const p of payments) {
    const label = `${p.payee_name} / ${p.payment_reference}`;
    if (!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(p.payee_bank_bic)) errors.push(`${label}: invalid BIC ${p.payee_bank_bic}`);
    if (!/^\d{3,34}$/.test(p.payee_account_number)) errors.push(`${label}: account number must be digits only`);
    if (toCents(p.amount) <= 0) errors.push(`${label}: amount must be > 0`);
    if (!p.payee_name.trim()) errors.push(`${label}: beneficiary name is empty`);
  }
  const sum = payments.reduce((s, p) => s + toCents(p.amount), 0);
  if (sum !== toCents(ctx.batch.total_amount))
    errors.push(`Control total mismatch: rows ${centsToString(sum)} vs batch ${ctx.batch.total_amount}`);
  if (payments.length !== ctx.batch.payment_count)
    errors.push(`Row count mismatch: ${payments.length} rows vs batch ${ctx.batch.payment_count}`);
  return errors;
}

export function uobFileName(batch: Batch) {
  return `UOB_Bulk_${batch.batch_number}_${batch.value_date.replaceAll("-", "")}.xlsx`;
}

export async function buildUobWorkbook(payments: Payment[], ctx: Ctx): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = ctx.settings.company_name;
  wb.created = new Date();
  const ws = wb.addWorksheet("Bulk Payment");

  ws.columns = UOB_COLUMNS.map((c) => ({ header: c.header, key: c.header, width: c.width }));
  ws.getRow(1).font = { bold: true };

  for (const p of payments) {
    const row: Record<string, string | number> = {};
    for (const c of UOB_COLUMNS) row[c.header] = c.value(p, ctx);
    ws.addRow(row);
  }
  UOB_COLUMNS.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    if (c.numeric) col.numFmt = "0.00";
    else col.eachCell((cell, rowNo) => { if (rowNo > 1) cell.numFmt = "@"; }); // keep leading zeros in account numbers
  });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
