import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    order: { findFirst: vi.fn() },
    workspace: { findFirst: vi.fn() },
    workspaceMember: { findFirst: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));

import {
  hasBusinessManagerPurchase,
  isWorkspaceEntitled,
} from "@/lib/business-manager-access";
import { BUSINESS_MANAGER_PRODUCT_SLUG } from "@/lib/product-slugs";

const user = { id: "owner-1", email: "owner@example.test" };

describe("HADAF Business Manager web-app entitlement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.order.findFirst.mockResolvedValue(null);
    mocks.db.workspace.findFirst.mockResolvedValue(null);
  });

  it("uses a product identifier that is distinct from both workbook products", async () => {
    expect(BUSINESS_MANAGER_PRODUCT_SLUG).toBe("hadaf-business-manager");
    expect(BUSINESS_MANAGER_PRODUCT_SLUG).not.toBe("freelancer-business-manager");
    expect(BUSINESS_MANAGER_PRODUCT_SLUG).not.toBe("freelancer-business-manager-free");
  });

  it("grants a user entitlement only through a PAID web-app order bound to that user", async () => {
    await expect(hasBusinessManagerPurchase(user)).resolves.toBe(false);
    expect(mocks.db.order.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        status: "PAID",
        userId: user.id,
        items: {
          some: {
            product: { is: { slug: "hadaf-business-manager" } },
          },
        },
      }),
      select: { id: true },
    });
  });

  it("checks workspace ownership against the web-app SKU, not workbook purchases", async () => {
    await expect(isWorkspaceEntitled("workspace-1")).resolves.toBe(false);
    expect(mocks.db.workspace.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: "workspace-1",
        owner: {
          is: {
            orders: {
              some: {
                status: "PAID",
                items: {
                  some: {
                    product: { is: { slug: "hadaf-business-manager" } },
                  },
                },
              },
            },
          },
        },
      }),
      select: { id: true },
    });
  });
});
