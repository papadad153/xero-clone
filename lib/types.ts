export type Role = "pending" | "staff" | "approver" | "admin";
export type BillStatus = "draft" | "awaiting_approval" | "approved" | "paid" | "void";
export type BatchStatus = "draft" | "exported" | "paid" | "cancelled";
export type PaymentStatus = "pending" | "exported" | "paid" | "failed" | "cancelled";
export type PaymentMethod = "FAST" | "GIRO";

export interface Profile { id: string; email: string; full_name: string | null; role: Role }

export interface Supplier {
  id: string; name: string; uen: string | null; email: string | null; phone: string | null;
  bank_name: string | null; bank_bic: string | null; account_number: string | null; account_name: string | null;
  payment_method: PaymentMethod; is_active: boolean; notes: string | null; bank_complete: boolean; paynow_type: "UEN" | "MOBILE" | null; paynow_value: string | null;
  alias: string | null; capacity: number | null; availability_calendar: string | null; calendar_name: string | null;
  wa_chat: string | null; company_name: string | null; berth: string | null; pet_friendly: string | null;
  gst: string | null; commission_pct: number | null; meet_up_point: string | null; captain_contact: string | null; address: string | null;
}

export interface Bill {
  id: string; supplier_id: string; bill_number: string; reference: string | null;
  bill_date: string; due_date: string; currency: string;
  subtotal: string; gst_amount: string; total: string; amount_paid: string; balance: string;
  status: BillStatus; notes: string | null; approved_at: string | null;
  suppliers?: { name: string } | null;
}

export interface Batch {
  id: string; batch_number: string; value_date: string; status: BatchStatus;
  originating_account_number: string | null; total_amount: string; payment_count: number;
  file_name: string | null; created_at: string; exported_at: string | null; paid_at: string | null; cancelled_at: string | null;
}

export interface Payment {
  id: string; batch_id: string; bill_id: string; supplier_id: string; amount: string;
  payee_name: string; payee_bank_bic: string; payee_account_number: string; payee_email: string | null;
  payment_method: PaymentMethod; payment_reference: string; status: PaymentStatus;
  failure_reason: string | null; paid_at: string | null;
}

export interface CompanySettings {
  company_name: string; uob_company_id: string | null; originating_account_number: string | null;
  originating_account_name: string | null; default_payment_method: PaymentMethod;
  uen: string | null; address: string | null; business_contact: string | null; bank_label: string | null;
  receiving_account_name: string | null; receiving_account_number: string | null; paynow_id: string | null; instagram: string | null; website: string | null;
}

export type TaskStatus = "todo" | "doing" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type Team = "sales" | "operations";
export type LeadSource = "lead_connector" | "website" | "whatsapp" | "referral" | "other";
export type DealStage = "new" | "quoted" | "won" | "confirmed" | "completed" | "lost";

export interface TaskLink { label: string; url: string }

export interface Task {
  id: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority;
  team: Team; owner_id: string | null; due_at: string | null; deal_id: string | null; step_no: number | null;
  links: TaskLink[]; position: number; completed_at: string | null; created_at: string;
}

export interface Deal {
  id: string; client_name: string; client_phone: string | null; client_email: string | null; source: LeadSource;
  lead_received_at: string; charter_date: string | null; yacht: string | null; pax: number | null;
  sales_rep_id: string | null; coo_owner_id: string | null; stage: DealStage; notes: string | null; created_at: string;
}

export type Member = Pick<Profile, "id" | "email" | "full_name">;

export interface YachtRate { id?: string; min_pax: number; max_pax: number; weekday_rate: string | null; weekend_rate: string | null; holiday_rate: string | null }
export interface Yacht { id: string; supplier_id: string; name: string; max_pax: number | null; base_hours: string | null; is_active: boolean; yacht_rates?: YachtRate[]; yacht_amenities?: YachtAmenity[]; yacht_addons?: YachtAddon[] }

export interface YachtAmenity { id?: string; position: number; name: string; quantity: string }
export interface YachtAddon { id?: string; position: number; name: string; unit_label: string; price: string | null }

export interface Invoice {
  id: string; invoice_no: string; year: number; seq: number; status: "draft" | "sent" | "paid" | "void";
  invoice_date: string; client_company: string; client_address: string | null; client_contact: string | null;
  client_mobile: string | null; client_email: string | null; client_ref: string | null;
  yacht_id: string | null; yacht_name: string; charter_date: string | null; start_time: string | null; end_time: string | null;
  hours: string | null; guests: number | null; service_pct: string; subtotal: string; service_amount: string;
  discount: string; total: string; notes: string | null; invoice_lines?: InvoiceLine[];
}
export interface InvoiceLine { id?: string; position: number; line_type: "priced" | "included" | "complimentary"; description: string; quantity: string | null; amount: string | null }
export interface InvoiceCompany {
  company_name: string; uen: string | null; address: string | null; business_contact: string | null; bank_label: string | null;
  receiving_account_name: string | null; receiving_account_number: string | null; paynow_id: string | null;
  instagram: string | null; website: string | null;
}
