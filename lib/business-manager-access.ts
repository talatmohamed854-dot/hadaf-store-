import type { Prisma } from "@prisma/client";
import type { SessionUser } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * A paid HADAF Business Manager order grants a permanent product
 * entitlement. The order must be bound to the signed-in user ID; email-only
 * matching is unsafe while account email verification is not implemented.
 * Free workbook orders and pending/refunded orders do not grant access.
 *
 * Team members receive access through an entitled workspace owner; they do
 * not need to purchase a second copy merely to accept a workspace invitation.
 */
export const BUSINESS_MANAGER_PRODUCT_SLUG = "freelancer-business-manager";

const paidBusinessManagerOrder = {
  status: "PAID",
  items: {
    some: {
      product: {
        is: { slug: BUSINESS_MANAGER_PRODUCT_SLUG },
      },
    },
  },
} satisfies Prisma.OrderWhereInput;

type UserIdentity = Pick<SessionUser, "id" | "email">;

export async function hasBusinessManagerPurchase(user: UserIdentity): Promise<boolean> {
  const order = await db.order.findFirst({
    where: {
      ...paidBusinessManagerOrder,
      userId: user.id,
    },
    select: { id: true },
  });

  return Boolean(order);
}

export async function isWorkspaceEntitled(workspaceId: string): Promise<boolean> {
  const workspace = await db.workspace.findFirst({
    where: {
      id: workspaceId,
      owner: {
        is: {
          orders: {
            some: paidBusinessManagerOrder,
          },
        },
      },
    },
    select: { id: true },
  });

  return Boolean(workspace);
}

export async function hasBusinessManagerAccess(user: UserIdentity): Promise<boolean> {
  const [hasPurchase, invitedToEntitledWorkspace] = await Promise.all([
    hasBusinessManagerPurchase(user),
    db.workspaceMember.findFirst({
      where: {
        userId: user.id,
        workspace: {
          is: {
            owner: {
              is: {
                orders: {
                  some: paidBusinessManagerOrder,
                },
              },
            },
          },
        },
      },
      select: { id: true },
    }),
  ]);

  return hasPurchase || Boolean(invitedToEntitledWorkspace);
}
