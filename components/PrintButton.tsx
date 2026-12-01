"use client";
export function PrintButton() {
  return <button type="button" className="btn-primary" onClick={() => window.print()}>Download PDF / Print</button>;
}
