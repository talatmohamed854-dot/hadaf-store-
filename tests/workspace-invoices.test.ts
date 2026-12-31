import { describe, expect, it } from "vitest";
import {
  getWorkspaceInvoiceDisplayStatus,
  isWorkspaceInvoiceOverdue,
} from "@/lib/workspace-invoices";

describe("workspace invoice overdue status", () => {
  const now = new Date("2026-12-31T12:00:00.000Z");
  const yesterday = new Date("2026-12-30T00:00:00.000Z");
  const today = new Date("2026-12-31T00:00:00.000Z");
  const tomorrow = new Date("2027-01-01T00:00:00.000Z");

  it("marks a partially paid invoice overdue after its due date", () => {
    expect(isWorkspaceInvoiceOverdue("PARTIAL", yesterday, 100, 35, now)).toBe(true);
    expect(getWorkspaceInvoiceDisplayStatus("PARTIAL", yesterday, 100, 35, now)).toBe("OVERDUE");
  });

  it("does not mark an invoice overdue during its due date", () => {
    expect(isWorkspaceInvoiceOverdue("SENT", today, 100, 0, now)).toBe(false);
    expect(getWorkspaceInvoiceDisplayStatus("SENT", today, 100, 0, now)).toBe("SENT");
  });

  it("does not mark a future-due invoice overdue", () => {
    expect(isWorkspaceInvoiceOverdue("PARTIAL", tomorrow, 100, 35, now)).toBe(false);
  });

  it("does not mark a fully paid invoice overdue", () => {
    expect(isWorkspaceInvoiceOverdue("PARTIAL", yesterday, 100, 100, now)).toBe(false);
  });

  it("does not mark cancelled or draft invoices overdue", () => {
    expect(isWorkspaceInvoiceOverdue("CANCELLED", yesterday, 100, 0, now)).toBe(false);
    expect(isWorkspaceInvoiceOverdue("DRAFT", yesterday, 100, 0, now)).toBe(false);
  });

  it("does not mark an invoice without a due date overdue", () => {
    expect(isWorkspaceInvoiceOverdue("SENT", null, 100, 0, now)).toBe(false);
  });
});
