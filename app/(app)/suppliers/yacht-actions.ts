"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";

export async function saveYacht(fd: FormData) {
  const supabase = await createClient();
  const supplierId = String(fd.get("supplier_id"));
  const id = String(fd.get("id") ?? "") || null;
  const path = `/suppliers/${supplierId}`;
  const name = String(fd.get("name") ?? "").trim();
  if (!name) back(path, "error", "Yacht name is required.");
  const int = (v: FormDataEntryValue | null) => (/^\d+$/.test(String(v ?? "").trim()) ? Number(v) : null);
  const mins = fd.getAll("min"), maxs = fd.getAll("max"), wd = fd.getAll("wd"), we = fd.getAll("we"), ph = fd.getAll("ph");
  const rates: { min: number; max: number; wd: string; we: string; ph: string }[] = [];
  for (let i = 0; i < mins.length; i++) {
    const row = [mins[i], maxs[i], wd[i], we[i], ph[i]].map((x) => String(x ?? "").trim());
    if (row.every((x) => !x)) continue;
    const min = int(mins[i]), max = int(maxs[i]);
    if (min === null || max === null || max < min) back(path, "error", `${name}: tier ${i + 1} needs a valid guest range (from ≤ to).`);
    rates.push({ min, max, wd: row[2], we: row[3], ph: row[4] });
  }
  rates.sort((a, b) => a.min - b.min);
  for (let i = 1; i < rates.length; i++)
    if (rates[i].min <= rates[i - 1].max) back(path, "error", `${name}: guest ranges overlap (${rates[i - 1].min}–${rates[i - 1].max} and ${rates[i].min}–${rates[i].max}).`);
  const an = fd.getAll("amenity_name"), aq = fd.getAll("amenity_qty");
  const amenities = an.map((n, i) => ({ name: String(n).trim(), qty: String(aq[i] ?? "").trim() })).filter((a) => a.name);
  const dn = fd.getAll("addon_name"), du = fd.getAll("addon_unit"), dp = fd.getAll("addon_price");
  const addons = dn.map((n, i) => ({ name: String(n).trim(), unit: String(du[i] ?? "").trim(), price: String(dp[i] ?? "").trim() })).filter((a) => a.name);
  const hours = Number(String(fd.get("base_hours") ?? "").trim());
  const { error } = await supabase.rpc("save_yacht", {
    p_id: id, p_supplier: supplierId, p_name: name, p_max_pax: int(fd.get("max_pax")),
    p_base_hours: hours > 0 ? hours : null, p_rates: rates, p_amenities: amenities, p_addons: addons,
  });
  if (error) back(path, "error", dbError(error));
  revalidatePath(path);
  back(path, "ok", `Yacht "${name}" saved.`);
}

export async function deleteYacht(fd: FormData) {
  const supabase = await createClient();
  const supplierId = String(fd.get("supplier_id"));
  const { error } = await supabase.from("yachts").delete().eq("id", String(fd.get("id")));
  if (error) back(`/suppliers/${supplierId}`, "error", dbError(error));
  revalidatePath(`/suppliers/${supplierId}`);
  back(`/suppliers/${supplierId}`, "ok", "Yacht removed.");
}
