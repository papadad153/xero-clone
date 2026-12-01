import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export async function getSessionProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("id,email,full_name,role").eq("id", user.id).single();
  return { supabase, user, profile: profile as Profile | null };
}

export const canApprove = (p: Profile | null) => p?.role === "approver" || p?.role === "admin";
export const isAdmin = (p: Profile | null) => p?.role === "admin";
export const isMember = (p: Profile | null) => !!p && p.role !== "pending";

/** Turn Postgres/PostgREST errors into a short readable message. */
export function dbError(e: { message?: string; code?: string } | null): string {
  if (!e) return "Unknown error";
  if (e.code === "23505") {
    if (e.message?.includes("bills_unique_number")) return "This supplier already has a bill with that number (duplicate invoice).";
    if (e.message?.includes("payments_one_open_per_bill")) return "One of the bills is already in an open payment batch.";
    if (e.message?.includes("suppliers_name_uq")) return "A supplier with that name already exists.";
    return "Duplicate record.";
  }
  if (e.code === "23514") {
    if (e.message?.includes("bank_bic")) return "Bank SWIFT/BIC must be 8 or 11 capital letters/numbers.";
    if (e.message?.includes("account_number")) return "Account number must be digits only (no spaces or dashes).";
    if (e.message?.includes("originating_account_number")) return "UOB account number must be exactly 10 digits.";
    if (e.message?.includes("bills_due_after_bill")) return "Due date cannot be before the bill date.";
    if (e.message?.includes("bills_total_positive")) return "Bill total must be greater than zero.";
    return "Some values are invalid: " + e.message;
  }
  return e.message ?? "Database error";
}
