"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPS = [
  { label: "Operations", links: [{ href: "/tasks", label: "Task board" }, { href: "/leads", label: "Leads" }, { href: "/invoices", label: "Invoices" }] },
  { label: "Payments", links: [
    { href: "/", label: "Overview" }, { href: "/bills", label: "Bills" }, { href: "/pay", label: "Pay suppliers" },
    { href: "/batches", label: "Batches" }, { href: "/suppliers", label: "Suppliers" },
  ] },
  { label: "Admin", links: [{ href: "/audit", label: "Audit log" }, { href: "/settings", label: "Settings" }] },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-x-1 gap-y-1">
      {GROUPS.map((g, gi) => (
        <div key={g.label} className="flex items-center gap-1">
          {gi > 0 && <span className="mx-2 h-4 w-px bg-slate-200" />}
          {g.links.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href}
                className={`rounded-md px-3 py-1.5 text-sm transition ${active ? "bg-brand-light font-medium text-brand" : "text-slate-600 hover:text-slate-900"}`}>
                {l.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
