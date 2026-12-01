import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Supplier Payments", description: "Bills, approvals and UOB bulk payments" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-800 antialiased">{children}</body>
    </html>
  );
}
