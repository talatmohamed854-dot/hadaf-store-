export function isWorkspaceInvoiceOverdue(
  status: string,
  dueDate: Date | null,
  total: number,
  paidAmount: number,
  now: Date = new Date()
): boolean {
  if (status !== "SENT" && status !== "PARTIAL") return false;
  if (!dueDate || !Number.isFinite(dueDate.getTime())) return false;

  // Invoice due dates are stored as date-only values at UTC midnight.
  // A due date remains valid through that calendar day.
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return dueDate.getTime() < todayUtc && total - paidAmount > 0.000001;
}

export function getWorkspaceInvoiceDisplayStatus(
  status: string,
  dueDate: Date | null,
  total: number,
  paidAmount: number,
  now: Date = new Date()
): string {
  return isWorkspaceInvoiceOverdue(status, dueDate, total, paidAmount, now)
    ? "OVERDUE"
    : status;
}
