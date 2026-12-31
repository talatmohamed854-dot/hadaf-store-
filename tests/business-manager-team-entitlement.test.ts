import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    order: { findFirst: vi.fn() },
    workspaceMember: { findFirst: vi.fn() }
  }
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { hasBusinessManagerAccess } from "@/lib/business-manager-access";

const invitedUser = { id: "member-1", email: "member@example.test" };

const paidWebAppOrder = {
  status: "PAID",
  items: {
    some: {
      product: {
        is: { slug: "hadaf-business-manager" }
      }
    }
  }
};

describe("HADAF workspace team-member entitlement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.order.findFirst.mockResolvedValue(null);
    mocks.db.workspaceMember.findFirst.mockResolvedValue(null);
  });

  it("grants an invited member access through a workspace owned by a paid app customer", async () => {
    mocks.db.workspaceMember.findFirst.mockResolvedValue({ id: "membership-1" });

    await expect(hasBusinessManagerAccess(invitedUser)).resolves.toBe(true);

    expect(mocks.db.order.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        ...paidWebAppOrder,
        userId: invitedUser.id
      }),
      select: { id: true }
    });
    expect(mocks.db.workspaceMember.findFirst).toHaveBeenCalledWith({
      where: {
        userId: invitedUser.id,
        workspace: {
          is: {
            owner: {
              is: {
                orders: { some: paidWebAppOrder }
              }
            }
          }
        }
      },
      select: { id: true }
    });
  });

  it("does not grant a team member access when the workspace owner has no paid app entitlement", async () => {
    await expect(hasBusinessManagerAccess(invitedUser)).resolves.toBe(false);

    expect(mocks.db.workspaceMember.findFirst).toHaveBeenCalledWith({
      where: {
        userId: invitedUser.id,
        workspace: {
          is: {
            owner: {
              is: {
                orders: {
                  some: {
                    status: "PAID",
                    items: {
                      some: {
                        product: {
                          is: { slug: "hadaf-business-manager" }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      select: { id: true }
    });
  });

  it("grants direct access to a user with their own paid app order even without team membership", async () => {
    mocks.db.order.findFirst.mockResolvedValue({ id: "paid-order-1" });

    await expect(hasBusinessManagerAccess(invitedUser)).resolves.toBe(true);

    expect(mocks.db.order.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        status: "PAID",
        userId: invitedUser.id,
        items: {
          some: {
            product: { is: { slug: "hadaf-business-manager" } }
          }
        }
      }),
      select: { id: true }
    });
    expect(mocks.db.workspaceMember.findFirst).toHaveBeenCalledOnce();
  });

  it("does not use a free workbook or the historical paid workbook SKU as team entitlement", async () => {
    await expect(hasBusinessManagerAccess(invitedUser)).resolves.toBe(false);

    const membershipQuery = mocks.db.workspaceMember.findFirst.mock.calls[0]?.[0];
    expect(membershipQuery.where.workspace.is.owner.is.orders.some).toEqual(paidWebAppOrder);
    expect(JSON.stringify(membershipQuery)).not.toContain("freelancer-business-manager-free");
    expect(JSON.stringify(membershipQuery)).not.toContain('"slug":"freelancer-business-manager"');
  });
});
