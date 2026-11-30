import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAdminFromCookies } from "@/lib/auth";

vi.mock("@/lib/prisma", () => ({
  prisma: { gourmetOffer: { count: vi.fn(), aggregate: vi.fn() } },
}));
vi.mock("@/lib/auth", () => ({ getAdminFromCookies: vi.fn() }));

describe("GET /api/admin/gourmet-offers/stats", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renvoie 401 sans session admin", async () => {
    vi.mocked(getAdminFromCookies).mockResolvedValue(null);
    const { GET } = await import("../route");
    const res = await GET();
    expect(res.status).toBe(401);
    expect(prisma.gourmetOffer.count).not.toHaveBeenCalled();
  });

  it("agrège total, actifs, expirés, en cours et montant", async () => {
    vi.mocked(getAdminFromCookies).mockResolvedValue({ id: 1 } as never);
    vi.mocked(prisma.gourmetOffer.count)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    vi.mocked(prisma.gourmetOffer.aggregate).mockResolvedValue({
      _sum: { price: 123.5 },
    } as never);
    const { GET } = await import("../route");

    expect(await (await GET()).json()).toEqual({
      totalIssued: 10,
      totalAmount: 123.5,
      active: 6,
      expired: 3,
      inProgress: 1,
    });
  });

  it("renvoie un montant 0 quand la somme est nulle", async () => {
    vi.mocked(getAdminFromCookies).mockResolvedValue({ id: 1 } as never);
    vi.mocked(prisma.gourmetOffer.count).mockResolvedValue(0);
    vi.mocked(prisma.gourmetOffer.aggregate).mockResolvedValue({
      _sum: { price: null },
    } as never);
    const { GET } = await import("../route");
    expect((await (await GET()).json()).totalAmount).toBe(0);
  });
});
