import type { SupabaseClient } from "@supabase/supabase-js";
import type { YachtOption } from "@/components/InvoiceForm";

export async function loadYachtOptions(supabase: SupabaseClient): Promise<YachtOption[]> {
  const { data } = await supabase.from("yachts")
    .select("id,name,max_pax,base_hours,is_active,suppliers(name),yacht_rates(*),yacht_amenities(*),yacht_addons(*)")
    .eq("is_active", true).order("name");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data ?? []) as any[]).map((y) => ({
    id: y.id, name: y.name, supplier: y.suppliers?.name ?? "", max_pax: y.max_pax, base_hours: y.base_hours,
    rates: (y.yacht_rates ?? []).slice().sort((a: { min_pax: number }, b: { min_pax: number }) => a.min_pax - b.min_pax),
    amenities: y.yacht_amenities ?? [], addons: (y.yacht_addons ?? []).slice().sort((a: { position: number }, b: { position: number }) => a.position - b.position),
  }));
}
