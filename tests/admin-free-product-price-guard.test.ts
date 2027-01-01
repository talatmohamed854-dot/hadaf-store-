import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  db: {
    product: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));

import { POST } from "@/app/api/admin/products/route";
import { PATCH } from "@/app/api/admin/products/[id]/route";

const freeProductData = {
  slug: "freelancer-business-manager-free",
  name: "HADAF Free Edition",
  nameAr: "نسخة HADAF المجانية",
  description: "A free trial workbook.",
  descriptionAr: "ملف تجريبي مجاني.",
  priceCents: 500,
  currency: "USD",
  category: "Free Trial",
  imageUrl: null,
  fileKey: null,
  active: true,
  featured: false,
};

function postRequest(body: unknown) {
  return new NextRequest("https://store.test/api/admin/products", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function patchRequest(body: unknown) {
  return new NextRequest("https://store.test/api/admin/products/product-free", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({ id: "product-free" }) };

describe("free workbook price protection in admin APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.db.product.findUnique.mockResolvedValue({
      slug: "freelancer-business-manager-free",
      priceCents: 0,
    });
    mocks.db.product.create.mockResolvedValue({ id: "product-free", ...freeProductData });
    mocks.db.product.update.mockResolvedValue({ id: "product-free", priceCents: 0 });
  });

  it("rejects creating the free workbook with a non-zero price", async () => {
    const response = await POST(postRequest(freeProductData));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toMatch(/must remain priced at zero/i);
    expect(mocks.db.product.create).not.toHaveBeenCalled();
  });

  it("rejects changing the existing free workbook to a non-zero price", async () => {
    const response = await PATCH(patchRequest({ priceCents: 500 }), context);
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toMatch(/must remain priced at zero/i);
    expect(mocks.db.product.findUnique).toHaveBeenCalledWith({
      where: { id: "product-free" },
      select: { slug: true, priceCents: true },
    });
    expect(mocks.db.product.update).not.toHaveBeenCalled();
  });

  it("allows restoring the free workbook price to zero", async () => {
    const response = await PATCH(patchRequest({ priceCents: 0 }), context);

    expect(response.status).toBe(200);
    expect(mocks.db.product.update).toHaveBeenCalledWith({
      where: { id: "product-free" },
      data: { priceCents: 0 },
    });
  });

  it("does not read or update a product when administrator authorization fails", async () => {
    mocks.requireAdmin.mockResolvedValue(
      new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
    );

    const response = await PATCH(patchRequest({ priceCents: 500 }), context);

    expect(response.status).toBe(401);
    expect(mocks.db.product.findUnique).not.toHaveBeenCalled();
    expect(mocks.db.product.update).not.toHaveBeenCalled();
  });
});
